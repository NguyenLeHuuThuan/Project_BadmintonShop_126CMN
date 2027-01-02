<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\OtpRequest;
use App\Models\SocialAccount;
use App\Models\User;
use App\Services\Auth\AuthRedirect;
use App\Services\Auth\AuthSession;
use App\Services\Auth\Otp;
use App\Traits\ApiResponse;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Throwable;

class SocialAuthController extends Controller
{
    use ApiResponse;

    public function redirect(Request $request, string $provider): RedirectResponse
    {
        if (! $this->configured($provider)) {
            return $this->loginError($provider, 'unavailable');
        }

        $intended = $request->query('intended');
        if (is_string($intended) && ($path = AuthRedirect::path($intended))) {
            $request->session()->put('url.intended', $path);
        }

        $request->session()->forget('auth.social');
        $request->session()->put('auth.oauth_provider', $provider);

        try {
            return Socialite::driver($provider)->redirect();
        } catch (Throwable) {
            $request->session()->forget(['auth.oauth_provider', 'state']);
            Log::warning('OAuth provider redirect failed.', ['provider' => $provider]);

            return $this->loginError($provider, 'failed');
        }
    }

    public function callback(Request $request, string $provider): RedirectResponse
    {
        if (! $this->configured($provider)) {
            return $this->loginError($provider, 'unavailable');
        }

        if ($request->session()->get('auth.oauth_provider') !== $provider) {
            return $this->loginError($provider, 'state');
        }

        $request->session()->forget('auth.oauth_provider');
        if ($request->query->has('error')) {
            $state = $request->session()->pull('state');
            $returnedState = $request->query('state');

            $reason = $request->query('error') === 'access_denied' ? 'cancelled' : 'failed';

            return $this->loginError($provider, is_string($state) && is_string($returnedState) && hash_equals($state, $returnedState)
                ? $reason : 'state');
        }

        try {
            $driver = Socialite::driver($provider);
            if ($provider === 'facebook') {
                $driver->fields(['id', 'name', 'email', 'picture.width(1920)']);
            }
            $identity = $driver->user();
        } catch (InvalidStateException) {
            return $this->loginError($provider, 'state');
        } catch (Throwable) {
            // Provider exceptions can contain OAuth tokens or client credentials.
            Log::warning('OAuth provider callback failed.', ['provider' => $provider]);

            return $this->loginError($provider, 'failed');
        }

        $id = (string) $identity->getId();
        if ($id === '' || strlen($id) > 255) {
            return $this->loginError($provider, 'failed');
        }

        $email = strtolower(trim((string) $identity->getEmail()));
        if (strlen($email) > 255 || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $this->loginError($provider, 'email');
        }

        $avatar = $identity->getAvatar();
        $profile = [
            'provider' => $provider,
            'provider_id' => $id,
            'provider_email' => $email,
            'provider_avatar' => is_string($avatar) && Str::startsWith($avatar, 'https://') && strlen($avatar) <= 500
                ? $avatar : null,
            'name' => Str::substr(trim((string) $identity->getName()) ?: Str::before($email, '@'), 0, 100),
        ];

        $claims = $identity->getRaw();
        $domain = Str::afterLast($email, '@');
        $authoritative = $provider === 'google' && ($claims['email_verified'] ?? false) === true
            && ($domain === 'gmail.com' || $domain === ($claims['hd'] ?? null));

        $result = $this->resolveAccount($profile, $authoritative);
        if (is_string($result)) {
            return $this->loginError($provider, $result);
        }

        if ($result === null) {
            // The current owner must confirm email addresses for which the provider is not authoritative.
            $request->session()->put('auth.social', ['email' => $email, 'profile' => $profile]);
            try {
                $data = $this->sendChallenge($request, $profile);
            } catch (HttpResponseException $exception) {
                $retry = (int) $exception->getResponse()->headers->get('Retry-After', 60);
                $request->session()->put('auth.social.resendAt', now()->addSeconds($retry)->timestamp);

                return $this->redirectToFrontend('/verify-social');
            }

            return $this->redirectToFrontend('/verify-social'.($data['deliveryFailed'] ? '?mail=retry' : ''));
        }

        return $this->redirectToFrontend($this->signIn($request, $result));
    }

    public function resend(Request $request): JsonResponse
    {
        $profile = $request->session()->get('auth.social.profile');
        if (! $profile) {
            return $this->error('Vui lòng bắt đầu đăng nhập bằng Google hoặc Facebook.', 409);
        }

        $data = $this->sendChallenge($request, $profile);

        return $this->success($data, $data['deliveryFailed'] ? 'Chưa gửi được email. Vui lòng gửi lại mã sau.'
            : 'Mã xác thực đã được gửi đến email của bạn.');
    }

    public function verify(OtpRequest $request): JsonResponse
    {
        $challenge = $request->session()->get('auth.social', []);
        $digest = $challenge['digest'] ?? null;
        if (! $digest || $challenge['expiresAt'] <= now()->timestamp
            || ! Otp::isCorrect('social', $digest, $request->validated('code'),
                fn () => $request->session()->forget('auth.social.digest'))) {
            $message = 'Mã không chính xác hoặc đã hết hiệu lực. Bạn có thể gửi lại mã.';

            return $this->error($message, 422, ['code' => [$message]]);
        }

        $result = $this->resolveAccount($challenge['profile'], emailConfirmed: true);
        if ($result === 'server') {
            return $this->error('Không thể hoàn tất đăng nhập. Vui lòng thử lại.', 503);
        }

        $request->session()->forget('auth.social');
        if (! $result instanceof User) {
            $message = match ($result) {
                'banned' => 'Tài khoản của bạn đã bị khóa.',
                'inactive' => 'Tài khoản của bạn đang ngừng hoạt động.',
                default => 'Tài khoản liên kết hiện không thể đăng nhập.',
            };

            return $this->error($message, 403);
        }

        return $this->success(['redirect' => $this->signIn($request, $result)], 'Đăng nhập thành công.');
    }

    private function resolveAccount(array $profile, bool $emailConfirmed): User|string|null
    {
        try {
            try {
                return $this->storeLink($profile, $emailConfirmed);
            } catch (UniqueConstraintViolationException) {
                // A concurrent callback can create the same account or claim the same username.
                return $this->storeLink($profile, $emailConfirmed);
            }
        } catch (QueryException) {
            Log::warning('OAuth account transaction failed.', ['provider' => $profile['provider']]);

            return 'server';
        }
    }

    private function storeLink(array $profile, bool $emailConfirmed): User|string|null
    {
        return DB::transaction(function () use ($profile, $emailConfirmed) {
            $account = SocialAccount::where('provider', $profile['provider'])
                ->where('provider_id', $profile['provider_id'])->lockForUpdate()->first();
            $email = $profile['provider_email'];
            $user = $account
                ? User::withTrashed()->whereKey($account->user_id)->lockForUpdate()->first()
                : User::withTrashed()->where('email', $email)->lockForUpdate()->first();

            if (($account && ! $user) || $user?->trashed()) {
                return 'account';
            }
            if ($user && $user->status !== 'active') {
                return $user->status === 'banned' ? 'banned' : 'inactive';
            }
            if ($user && (! $account || $user->email_verified_at === null) && strtolower($user->email) !== $email) {
                return 'account';
            }
            if ((! $account || $user->email_verified_at === null) && ! $emailConfirmed) {
                return null;
            }

            if (! $user) {
                $base = substr(Str::slug(Str::before($email, '@'), '_'), 0, 20) ?: 'customer';
                $username = strlen($base) < 4 ? 'user_'.$base : $base;
                if (User::withTrashed()->where('username', $username)->exists()) {
                    $username .= '_'.Str::lower(Str::random(8));
                }

                $user = User::create([
                    'name' => $profile['name'],
                    'email' => $email,
                    'username' => $username,
                    'avatar' => $profile['provider_avatar'],
                    'role' => 'customer',
                    'status' => 'active',
                    'email_verified_at' => now(),
                    'password' => null,
                ]);
            } else {
                if ($user->email_verified_at === null) {
                    // A pending password registration has not demonstrated ownership of this address.
                    $user->forceFill([
                        'email_verified_at' => now(),
                        'password' => null,
                        'remember_token' => null,
                        'verification_code' => null,
                        'verification_code_expires_at' => null,
                    ]);
                    DB::table('password_reset_tokens')->where('email', $user->email)->delete();
                }
                $user->avatar = $user->avatar ?: $profile['provider_avatar'];
                $user->save();
            }

            if ($account) {
                $account->update([
                    'provider_email' => $email,
                    'provider_avatar' => $profile['provider_avatar'] ?? $account->provider_avatar,
                ]);
            } else {
                $user->socialAccounts()->create($profile);
            }

            return $user;
        }, 3);
    }

    private function sendChallenge(Request $request, array $profile): array
    {
        $email = $profile['provider_email'];
        Otp::reserveSend('social', $email);
        $code = Otp::generate();
        $data = Otp::challenge($email);
        $request->session()->put('auth.social', $data + ['digest' => Hash::make($code), 'profile' => $profile]);

        return $data + ['deliveryFailed' => ! Otp::send($email, $profile['name'], $code, 'social')];
    }

    private function configured(string $provider): bool
    {
        return filled(config("services.{$provider}.client_id"))
            && filled(config("services.{$provider}.client_secret"))
            && filled(config("services.{$provider}.redirect"));
    }

    private function signIn(Request $request, User $user): string
    {
        Auth::login($user, true);

        $path = AuthSession::signedIn($request, $user);
        [$destination, $fragment] = array_pad(explode('#', $path, 2), 2, null);

        return $destination.(str_contains($destination, '?') ? '&' : '?').'oauth_status=success'
            .($fragment === null ? '' : '#'.$fragment);
    }

    private function loginError(string $provider, string $reason): RedirectResponse
    {
        return $this->redirectToFrontend('/login?'.http_build_query(['error' => $reason, 'provider' => $provider]));
    }

    private function redirectToFrontend(string $path): RedirectResponse
    {
        return redirect()->away(AuthRedirect::frontend($path))
            ->header('Referrer-Policy', 'no-referrer')
            ->header('Cache-Control', 'no-store');
    }
}
