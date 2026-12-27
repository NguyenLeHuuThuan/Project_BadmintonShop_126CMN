<?php

namespace App\Services\Auth;

use App\Mail\VerificationCodeMail;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Mail\Transport\LogTransport;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Throwable;

class Otp
{
    public const LIFETIME = 600;

    private const COOLDOWN = 60;

    private const MAX_ATTEMPTS = 5;

    public static function generate(): string
    {
        return (string) random_int(100000, 999999);
    }

    public static function reserveSend(string $purpose, string $email): void
    {
        $key = 'otp:send:'.$purpose.':'.hash('sha256', strtolower($email));

        try {
            $remaining = Cache::lock($key.':lock', 5)->block(2, function () use ($key) {
                if (RateLimiter::tooManyAttempts($key, 1)) {
                    return max(1, RateLimiter::availableIn($key));
                }

                RateLimiter::hit($key, self::COOLDOWN);

                return 0;
            });
        } catch (LockTimeoutException) {
            $remaining = 2;
        }

        if ($remaining > 0) {
            throw new HttpResponseException(response()->json([
                'success' => false,
                'message' => "Vui lòng chờ {$remaining} giây trước khi gửi lại mã.",
                'data' => ['retryAfter' => $remaining],
            ], 429, ['Retry-After' => $remaining]));
        }
    }

    public static function isCorrect(string $purpose, string $digest, string $code, callable $invalidate): bool
    {
        if (Hash::check($code, $digest)) {
            return true;
        }

        $key = 'otp:attempts:'.$purpose.':'.hash('sha256', $digest);

        if (RateLimiter::hit($key, self::LIFETIME) >= self::MAX_ATTEMPTS) {
            $invalidate();
        }

        return false;
    }

    public static function challenge(string $email): array
    {
        return [
            'email' => $email,
            'expiresAt' => now()->addSeconds(self::LIFETIME)->timestamp,
            'resendAt' => now()->addSeconds(self::COOLDOWN)->timestamp,
        ];
    }

    public static function send(string $email, string $name, #[\SensitiveParameter] string $code, string $purpose): bool
    {
        try {
            $transport = Mail::mailer()->getSymfonyTransport();

            // The configured SMTP transport must never write the email body to the application log.
            if ($transport instanceof LogTransport) {
                Log::warning('OTP delivery requires an SMTP mailer.');

                return false;
            }

            Mail::to($email)->send(new VerificationCodeMail($code, $name, $purpose));

            return true;
        } catch (Throwable) {
            Log::warning('Unable to deliver an authentication email.');

            return false;
        }
    }
}
