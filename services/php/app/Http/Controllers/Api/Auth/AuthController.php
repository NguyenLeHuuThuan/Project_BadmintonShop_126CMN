<?php

namespace App\Http\Controllers\Api\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\OtpRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Models\User;
use App\Services\Auth\AuthSession;
use App\Services\Auth\Otp;
use App\Traits\ApiResponse;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    use ApiResponse;

    private const WRONG_CREDENTIALS = 'Email/tên đăng nhập hoặc mật khẩu không chính xác.';

    public function login(LoginRequest $request): JsonResponse
    {
        $identifier = $request->validated('identifier');
        $password = $request->validated('password');
        $key = 'auth:login:'.hash('sha256', $request->ip().'|'.$identifier);

        try {
            return Cache::lock($key.':lock', 15)->block(3, function () use ($request, $identifier, $password, $key) {
                if (RateLimiter::tooManyAttempts($key, 5)) {
                    $remaining = max(1, RateLimiter::availableIn($key));

                    return $this->error("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau {$remaining} giây.", 429)
                        ->header('Retry-After', (string) $remaining);
                }

                $field = str_contains($identifier, '@') ? 'email' : 'username';
                $user = User::whereRaw("LOWER({$field}) = ?", [$identifier])->first();
                $hash = $user?->password ?? Hash::make('badminton-shop-placeholder');

                if (! Hash::check($password, $hash) || $user?->password === null
                    || strtolower($user->{$field}) !== $identifier) {
                    RateLimiter::hit($key, 900);

                    return $this->error(self::WRONG_CREDENTIALS, 422, ['identifier' => [self::WRONG_CREDENTIALS]]);
                }

                RateLimiter::clear($key);

                if ($message = AuthSession::statusMessage($user)) {
                    return $this->error($message, 403);
                }

                if ($user->email_verified_at === null) {
                    $challenge = $request->session()->get('auth.verification');
                    if (($challenge['userId'] ?? null) !== $user->id || ! $this->samePassword($challenge, $user)) {
                        $request->session()->put('auth.verification', [
                            'userId' => $user->id,
                            'email' => $user->email,
                            'password' => hash('sha256', $user->password),
                            'expiresAt' => null,
                            'resendAt' => null,
                        ]);
                    }

                    return response()->json([
                        'success' => false,
                        'message' => 'Vui lòng xác thực email trước khi đăng nhập.',
                        'data' => ['verificationRequired' => true],
                    ], 409);
                }

                $credentials = ['id' => $user->id, 'role' => $user->role->value, 'status' => 'active', 'password' => $password,
                    fn ($query) => $query->whereNotNull('email_verified_at')];

                if (! Auth::attempt($credentials, $request->boolean('remember'))) {
                    RateLimiter::hit($key, 900);

                    return $this->error(self::WRONG_CREDENTIALS, 422, ['identifier' => [self::WRONG_CREDENTIALS]]);
                }

                $redirect = AuthSession::signedIn($request, Auth::user());

                return $this->success(['redirect' => $redirect], 'Đăng nhập thành công.');
            });
        } catch (LockTimeoutException) {
            return $this->error('Vui lòng đợi vài giây rồi thử đăng nhập lại.', 429);
        }
    }

    public function register(RegisterRequest $request): JsonResponse
    {
        $fields = $request->safe()->only(['name', 'email', 'phone', 'username', 'password']);
        $fields['password'] = Hash::make($fields['password']);
        $code = Otp::generate();

        try {
            $user = DB::transaction(function () use ($fields, $code) {
                $user = User::withTrashed()->where('email', $fields['email'])->lockForUpdate()->first();

                if ($user && ($user->trashed() || strtolower($user->email) !== $fields['email']
                    || $user->email_verified_at !== null || $user->status !== 'active'
                    || $user->role !== UserRole::CUSTOMER || $user->socialAccounts()->exists())) {
                    throw ValidationException::withMessages([
                        'email' => 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng chức năng Quên mật khẩu.',
                    ]);
                }

                $owner = User::withTrashed()->where('username', $fields['username'])->first();
                if ($owner && $owner->id !== $user?->id) {
                    throw ValidationException::withMessages(['username' => 'Tên đăng nhập này đã được sử dụng.']);
                }

                Otp::reserveSend('registration', $fields['email']);
                $user ??= new User(['role' => UserRole::CUSTOMER, 'status' => 'active']);
                $user->fill($fields);
                $this->setVerificationCode($user, $code);

                return $user;
            }, 3);
        } catch (UniqueConstraintViolationException) {
            $field = User::withTrashed()->where('email', $fields['email'])->exists() ? 'email' : 'username';
            throw ValidationException::withMessages([
                $field => $field === 'email'
                    ? 'Email này vừa được đăng ký. Vui lòng kiểm tra và thử lại.'
                    : 'Tên đăng nhập này đã được sử dụng.',
            ]);
        }

        return $this->sendVerification($request, $user, $code);
    }

    public function resendVerification(Request $request): JsonResponse
    {
        $challenge = $request->session()->get('auth.verification');
        $code = Otp::generate();
        $user = DB::transaction(function () use ($challenge, $code) {
            $user = $this->pendingUser($challenge);
            if (! $user) {
                return null;
            }

            Otp::reserveSend('registration', $user->email);
            $this->setVerificationCode($user, $code);

            return $user;
        }, 3);

        return $user ? $this->sendVerification($request, $user, $code)
            : $this->error('Vui lòng quay lại đăng nhập hoặc đăng ký để yêu cầu mã mới.', 409);
    }

    public function verifyEmail(OtpRequest $request): JsonResponse
    {
        $challenge = $request->session()->get('auth.verification');
        $result = DB::transaction(function () use ($challenge, $request) {
            $user = $this->pendingUser($challenge);

            if (! $user?->verification_code || ! $user->verification_code_expires_at
                || $user->verification_code_expires_at->isPast()
                || ! hash_equals($challenge['digest'] ?? '', hash('sha256', $user->verification_code))) {
                return null;
            }

            if (! Otp::isCorrect('registration', $user->verification_code, $request->validated('code'), function () use ($user) {
                $user->update(['verification_code' => null, 'verification_code_expires_at' => null]);
            })) {
                return $user->verification_code === null ? null : false;
            }

            $user->update([
                'email_verified_at' => now(),
                'verification_code' => null,
                'verification_code_expires_at' => null,
            ]);

            return $user->email;
        }, 3);

        if (! $result) {
            $message = $result === false ? 'Mã xác thực không chính xác.' : 'Mã không còn hiệu lực. Vui lòng gửi lại mã.';

            return $this->error($message, 422, ['code' => [$message]]);
        }

        $request->session()->forget('auth.verification');

        return $this->success(['email' => $result], 'Xác thực email thành công. Bạn có thể đăng nhập.');
    }

    public function session(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user && (AuthSession::statusMessage($user) || $user->email_verified_at === null)) {
            $this->clearSession($request);
            $user = null;
        }

        $challenge = fn (string $key) => Arr::only($request->session()->get('auth.'.$key, []),
            ['email', 'expiresAt', 'resendAt']);

        return $this->success([
            'user' => $user ? $user->only(['id', 'name', 'username', 'email', 'phone', 'birthday', 'gender', 'avatar', 'role', 'status', 'created_at'])
                + ['hasPassword' => $user->password !== null] : null,
            'verification' => $challenge('verification'),
            'recovery' => $challenge('recovery'),
            'social' => $challenge('social'),
            'reset' => $challenge('reset'),
        ])->header('Cache-Control', 'no-store');
    }

    public function logout(Request $request): JsonResponse
    {
        $this->clearSession($request);

        return $this->success(null, 'Đã đăng xuất.');
    }

    private function clearSession(Request $request): void
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
    }

    private function pendingUser(?array $challenge): ?User
    {
        if (! $challenge) {
            return null;
        }

        $user = User::whereKey($challenge['userId'])
            ->whereNull('email_verified_at')
            ->where('status', 'active')
            ->lockForUpdate()
            ->first();

        return $user && $this->samePassword($challenge, $user) ? $user : null;
    }

    private function samePassword(array $challenge, User $user): bool
    {
        return $user->password !== null && hash_equals($challenge['password'], hash('sha256', $user->password));
    }

    private function setVerificationCode(User $user, #[\SensitiveParameter] string $code): void
    {
        $user->verification_code = Hash::make($code);
        $user->verification_code_expires_at = now()->addSeconds(Otp::LIFETIME);
        $user->save();
    }

    private function sendVerification(Request $request, User $user, #[\SensitiveParameter] string $code): JsonResponse
    {
        $data = Otp::challenge($user->email);
        $data['expiresAt'] = $user->verification_code_expires_at->timestamp;
        $request->session()->put('auth.verification', $data + [
            'userId' => $user->id,
            'password' => hash('sha256', $user->password),
            'digest' => hash('sha256', $user->verification_code),
        ]);

        $sent = Otp::send($user->email, $user->name, $code, 'registration');

        return $this->success($data + ['deliveryFailed' => ! $sent],
            $sent ? 'Mã xác thực đã được gửi đến email của bạn.' : 'Chưa gửi được email. Vui lòng gửi lại mã sau.');
    }
}
