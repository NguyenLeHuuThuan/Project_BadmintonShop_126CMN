<?php

namespace App\Http\Controllers;

use App\Http\Requests\Auth\OtpRequest;
use App\Models\SocialAccount;
use App\Models\User;
use App\Services\Auth\AuthRedirect;
use App\Services\Auth\AuthSession;
use App\Services\Auth\Otp;
use App\Traits\ApiResponse;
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
            return $this->loginError('unavailable');
        }

        $intended = $request->query('intended');
        if (is_string($intended) && ($path = AuthRedirect::path($intended))) {
            $request->session()->put('url.intended', $path);
        }

        $request->session()->forget('auth.social');
        $request->session()->put('auth.oauth_provider', $provider);

        return Socialite::driver($provider)->redirect();
    }

    public function callback(Request $request, string $provider): RedirectResponse
    {
        if (! $this->configured($provider)) {
            return $this->loginError('unavailable');
        }

        if ($request->session()->get('auth.oauth_provider') !== $provider) {
            return $this->loginError('state');
        }

        $request->session()->forget('auth.oauth_provider');
        if ($request->query('error')) {
            $state = $request->session()->pull('state');
            $returnedState = $request->query('state');

            return $this->loginError(is_string($state) && is_string($returnedState) && hash_equals($state, $returnedState)
                ? 'cancelled' : 'state');
        }

        try {
            $identity = Socialite::driver($provider)->user();
        } catch (InvalidStateException) {
            return $this->loginError('state');
        } catch (Throwable) {
            // Provider exceptions can contain OAuth tokens or client credentials.
            Log::warning('OAuth provider callback failed.', ['provider' => $provider]);

            return $this->loginError('failed');
        }

        $id = (string) $identity->getId();
        if ($id === '' || strlen($id) > 255) {
            return $this->loginError('failed');
        }

        $account = SocialAccount::where('provider', $provider)->where('provider_id', $id)->first();
        if ($account) {
            $user = $account->user;
            if (AuthSession::statusMessage($user) || $user->email_verified_at === null) {
                return $this->loginError('account');
            }

            Auth::login($user, true);

            return redirect()->away(AuthRedirect::frontend(AuthSession::signedIn($request, $user)));
        }

        $email = strtolower(trim((string) $identity->getEmail()));
        if (strlen($email) > 255 || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $this->loginError('email');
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

        if (! $authoritative) {
            // The current owner must confirm email addresses for which the provider is not authoritative.
            $request->session()->put('auth.social', ['email' => $email, 'profile' => $profile]);
            try {
                $data = $this->sendChallenge($request, $profile);
            } catch (HttpResponseException $exception) {
                $retry = (int) $exception->getResponse()->headers->get('Retry-After', 60);
                $request->session()->put('auth.social.resendAt', now()->addSeconds($retry)->timestamp);

                return redirect()->away(AuthRedirect::frontend('/verify-social'));
            }

            return redirect()->away(AuthRedirect::frontend('/verify-social'.($data['deliveryFailed'] ? '?mail=retry' : '')));
        }

        $user = $this->link($profile);
        if (AuthSession::statusMessage($user)) {
            return $this->loginError('account');
        }

        Auth::login($user, true);

        return redirect()->away(AuthRedirect::frontend(AuthSession::signedIn($request, $user)));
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

        $user = $this->link($challenge['profile']);
        $request->session()->forget('auth.social');
        if ($message = AuthSession::statusMessage($user)) {
            return $this->error($message, 403);
        }

        Auth::login($user, true);

        return $this->success(['redirect' => AuthSession::signedIn($request, $user)], 'Đăng nhập thành công.');
    }

    private function link(array $profile): ?User
    {
        try {
            return $this->storeLink($profile);
        } catch (UniqueConstraintViolationException) {
            // A concurrent callback can create the same account or claim the same username.
            return $this->storeLink($profile);
        }
    }

    private function storeLink(array $profile): ?User
    {
        return DB::transaction(function () use ($profile) {
            $account = SocialAccount::where('provider', $profile['provider'])
                ->where('provider_id', $profile['provider_id'])->lockForUpdate()->first();
            if ($account) {
                return $account->user;
            }

            $email = $profile['provider_email'];
            $user = User::withTrashed()->where('email', $email)->lockForUpdate()->first();
            if ($user && ($user->trashed() || $user->status !== 'active' || strtolower($user->email) !== $email)) {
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

            $user->socialAccounts()->create($profile);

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

    private function loginError(string $reason): RedirectResponse
    {
        return redirect()->away(AuthRedirect::frontend('/login?oauth='.$reason));
    }
}
