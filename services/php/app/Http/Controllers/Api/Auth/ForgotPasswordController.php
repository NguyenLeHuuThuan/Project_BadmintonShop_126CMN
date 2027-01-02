<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\EmailRequest;
use App\Http\Requests\Auth\OtpRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Models\User;
use App\Services\Auth\Otp;
use App\Traits\ApiResponse;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use stdClass;

use function Illuminate\Support\defer;

class ForgotPasswordController extends Controller
{
    use ApiResponse;

    private const RESET_PREFIX = 'reset:';

    public function send(EmailRequest $request): JsonResponse
    {
        $email = $request->validated('email');
        Otp::reserveSend('recovery', $email);

        $code = Otp::generate();
        $digest = Hash::make($code);
        $user = DB::transaction(function () use ($email, $digest) {
            $user = $this->eligibleUser($email);
            if ($user) {
                $this->tokens($user->email)->updateOrInsert(
                    ['email' => $user->email],
                    ['token' => $digest, 'created_at' => now()],
                );
            }

            return $user;
        }, 3);

        if ($user) {
            defer(fn () => Otp::send($user->email, $user->name, $code, 'recovery'));
        }

        $challenge = Otp::challenge($email);
        $request->session()->forget('auth.reset');
        $request->session()->put('auth.recovery', $challenge);

        return $this->success($challenge, 'Nếu email thuộc tài khoản đủ điều kiện, mã đặt lại mật khẩu sẽ được gửi.');
    }

    public function verify(OtpRequest $request): JsonResponse
    {
        $email = $request->session()->get('auth.recovery.email');
        $resetToken = Str::random(64);

        $result = DB::transaction(function () use ($email, $request, $resetToken) {
            $user = $this->eligibleUser($email);
            $record = $user ? $this->tokens($user->email)->lockForUpdate()->first() : null;
            if (! $this->isCurrent($record) || str_starts_with($record->token, self::RESET_PREFIX)) {
                return null;
            }

            if (! Otp::isCorrect('recovery', $record->token, $request->validated('code'), function () use ($user) {
                $this->tokens($user->email)->delete();
            })) {
                return false;
            }

            $this->tokens($user->email)->update([
                'token' => self::RESET_PREFIX.Hash::make($resetToken),
                'created_at' => now(),
            ]);

            return true;
        }, 3);

        if (! $result) {
            $message = 'Mã không chính xác hoặc đã hết hiệu lực. Bạn có thể gửi lại mã.';

            return $this->error($message, 422, ['code' => [$message]]);
        }

        $data = ['email' => $email, 'expiresAt' => now()->addSeconds(Otp::LIFETIME)->timestamp];
        $request->session()->forget('auth.recovery');
        $request->session()->put('auth.reset', $data + ['token' => $resetToken]);

        return $this->success($data, 'Đã xác thực mã. Hãy chọn mật khẩu mới.');
    }

    public function reset(ResetPasswordRequest $request): JsonResponse
    {
        $grant = $request->session()->get('auth.reset');
        if (! $grant || $grant['expiresAt'] <= now()->timestamp) {
            return $this->error('Phiên đặt lại mật khẩu đã hết hạn. Vui lòng yêu cầu mã mới.', 409);
        }

        $password = Hash::make($request->validated('password'));
        $updated = DB::transaction(function () use ($grant, $password) {
            $user = $this->eligibleUser($grant['email']);
            $record = $user ? $this->tokens($user->email)->lockForUpdate()->first() : null;
            if (! $this->isCurrent($record) || ! str_starts_with($record->token, self::RESET_PREFIX)
                || ! Hash::check($grant['token'], substr($record->token, strlen(self::RESET_PREFIX)))) {
                return false;
            }

            $user->forceFill([
                'password' => $password,
                'remember_token' => Str::random(60),
                'verification_code' => null,
                'verification_code_expires_at' => null,
            ])->save();

            $this->tokens($user->email)->delete();
            DB::table(config('session.table'))->where('user_id', $user->id)->delete();

            return true;
        }, 3);

        $request->session()->forget('auth.reset');

        if (! $updated) {
            return $this->error('Phiên đặt lại mật khẩu đã hết hạn. Vui lòng yêu cầu mã mới.', 409);
        }

        if ($request->user()) {
            Auth::logout();
        }
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return $this->success(['email' => $grant['email']], 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.');
    }

    private function eligibleUser(?string $email): ?User
    {
        return $email === null ? null : User::where('email', $email)
            ->where('status', '!=', 'banned')
            ->lockForUpdate()
            ->first();
    }

    private function tokens(string $email): Builder
    {
        return DB::table('password_reset_tokens')->where('email', $email);
    }

    private function isCurrent(?stdClass $record): bool
    {
        return $record && $record->created_at
            && Carbon::parse($record->created_at)->addSeconds(Otp::LIFETIME)->isFuture();
    }
}
