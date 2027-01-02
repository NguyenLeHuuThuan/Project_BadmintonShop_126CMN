<?php

namespace App\Http\Controllers\Api\Seller;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\OtpRequest;
use App\Models\User;
use App\Services\Auth\Otp;
use App\Traits\ApiResponse;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;

class EmailController extends Controller
{
    use ApiResponse;

    private const SESSION_KEY = 'auth.seller_profile_email';
    private const PURPOSE = 'seller-profile-email';

    public function send(Request $request): JsonResponse
    {
        $user = $request->user();
        if (is_string($request->input('email'))) {
            $request->merge(['email' => strtolower(trim($request->input('email')))]);
        }

        $fields = $request->validate([
            'email' => ['required', 'email', 'max:255', Rule::notIn([strtolower($user->email)]), 'unique:users,email'],
            'current_password' => ['required', 'string', 'max:255', 'not_regex:/\x00/'],
        ], [
            'email.required' => 'Vui lòng nhập email mới.',
            'email.email' => 'Vui lòng nhập email hợp lệ.',
            'email.not_in' => 'Email mới phải khác email đăng nhập hiện tại.',
            'email.unique' => 'Email này đã được sử dụng.',
            'current_password.required' => 'Vui lòng nhập mật khẩu hiện tại.',
        ]);

        $key = 'seller-profile-email:password:'.$user->id;
        if (RateLimiter::tooManyAttempts($key, 5)) {
            return $this->throttled($key);
        }
        RateLimiter::hit($key, 900);
        if (! $user->password || ! Hash::check($fields['current_password'], $user->password)) {
            return $this->error('Mật khẩu hiện tại không chính xác.', 422, [
                'current_password' => ['Mật khẩu hiện tại không chính xác.'],
            ]);
        }
        RateLimiter::clear($key);

        $request->session()->forget(self::SESSION_KEY);

        return $this->deliver($request, [
            'userId' => $user->id,
            'previousEmail' => $user->email,
            'passwordDigest' => hash('sha256', $user->password),
            'email' => $fields['email'],
            'authorizedUntil' => now()->addMinutes(15)->timestamp,
        ]);
    }

    public function resend(Request $request): JsonResponse
    {
        $pending = $request->session()->get(self::SESSION_KEY);
        if (! $this->authorized($pending, $request->user())) {
            return $this->error('Phiên xác thực đã hết hạn. Vui lòng nhập lại mật khẩu.', 409);
        }

        return $this->deliver($request, $pending);
    }

    public function verify(OtpRequest $request): JsonResponse
    {
        $user = $request->user();
        $pending = $request->session()->get(self::SESSION_KEY);
        if (! $this->authorized($pending, $user)) {
            return $this->error('Phiên xác thực đã hết hạn. Vui lòng nhập lại mật khẩu.', 409);
        }
        if (! isset($pending['digest']) || $pending['expiresAt'] <= now()->timestamp) {
            return $this->error('Mã xác thực đã hết hiệu lực. Vui lòng gửi lại mã.', 422, [
                'code' => ['Vui lòng gửi lại mã.'],
            ]);
        }
        if (! Otp::isCorrect(self::PURPOSE, $pending['digest'], $request->validated('code'),
            fn () => $request->session()->forget(self::SESSION_KEY.'.digest'))) {
            return $this->error('Mã xác thực không chính xác.', 422, [
                'code' => ['Kiểm tra mã hoặc gửi lại mã mới.'],
            ]);
        }

        try {
            $updated = DB::transaction(function () use ($pending, $user) {
                $account = User::whereKey($user->id)->lockForUpdate()->firstOrFail();
                if (! $this->authorized($pending, $account) || ! $account->isSeller()
                    || $account->status !== 'active' || ! $account->email_verified_at) {
                    return null;
                }

                $account->forceFill(['email' => $pending['email'], 'email_verified_at' => now()])->save();
                DB::table('password_reset_tokens')->whereIn('email', [$pending['previousEmail'], $pending['email']])->delete();

                return $account->only(['id', 'email']);
            }, 3);
        } catch (UniqueConstraintViolationException) {
            $request->session()->forget(self::SESSION_KEY);

            return $this->error('Email này đã được sử dụng. Vui lòng chọn email khác.', 409);
        }

        $request->session()->forget(self::SESSION_KEY);

        return $updated ? $this->success($updated, 'Đã cập nhật email đăng nhập.')
            : $this->error('Phiên xác thực đã hết hạn. Vui lòng nhập lại mật khẩu.', 409);
    }

    private function authorized(?array $pending, User $user): bool
    {
        return $pending && $user->password && $pending['userId'] === $user->id
            && $pending['previousEmail'] === $user->email && $pending['authorizedUntil'] > now()->timestamp
            && hash_equals($pending['passwordDigest'], hash('sha256', $user->password));
    }

    private function deliver(Request $request, array $pending): JsonResponse
    {
        $user = $request->user();
        $key = 'seller-profile-email:send:'.$user->id;
        if (RateLimiter::tooManyAttempts($key, 5)) {
            return $this->throttled($key);
        }

        $email = $pending['email'];
        Otp::reserveSend(self::PURPOSE, $email);
        RateLimiter::hit($key, 3600);

        $code = Otp::generate();
        if (! Otp::send($email, $user->name, $code, 'profile-email')) {
            return $this->error('Chưa gửi được mã xác thực. Vui lòng thử lại sau.', 503);
        }

        $challenge = Otp::challenge($email);
        $request->session()->put(self::SESSION_KEY, array_replace($pending, $challenge, ['digest' => Hash::make($code)]));

        return $this->success($challenge, 'Đã gửi mã xác thực đến email mới.');
    }

    private function throttled(string $key): JsonResponse
    {
        return $this->error('Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.', 429)
            ->header('Retry-After', (string) RateLimiter::availableIn($key));
    }
}
