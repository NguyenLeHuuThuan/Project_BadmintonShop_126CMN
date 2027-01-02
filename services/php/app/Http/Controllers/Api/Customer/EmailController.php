<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Services\Auth\Otp;
use App\Traits\ApiResponse;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

class EmailController extends Controller
{
    use ApiResponse;

    public function send(Request $request): JsonResponse
    {
        $email = $request->input('email');
        if (is_string($email)) {
            $request->merge(['email' => strtolower(trim($email))]);
        }
        $email = $request->validate(['email' => ['required', 'email', 'max:255', 'unique:users,email']], [
            'email.required' => 'Vui lòng nhập email mới.',
            'email.email' => 'Vui lòng nhập email hợp lệ.',
            'email.unique' => 'Email này đã được sử dụng.',
        ])['email'];
        $user = $request->user();
        $key = 'profile-email:'.$user->id;
        if (RateLimiter::tooManyAttempts($key, 5)) {
            return $this->error('Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.', 429);
        }

        Otp::reserveSend('profile-email-current', $user->email);
        Otp::reserveSend('profile-email-new', $email);
        RateLimiter::hit($key, 3600);

        $request->session()->forget('auth.profile_email');
        $currentCode = Otp::generate();
        $newCode = Otp::generate();
        if (! Otp::send($user->email, $user->name, $currentCode, 'profile-email')
            || ! Otp::send($email, $user->name, $newCode, 'profile-email')) {
            return $this->error('Chưa gửi được mã xác thực. Vui lòng thử lại sau.', 503);
        }

        $request->session()->put('auth.profile_email', Otp::challenge($email) + [
            'userId' => $user->id,
            'currentEmail' => $user->email,
            'currentDigest' => Hash::make($currentCode),
            'newDigest' => Hash::make($newCode),
        ]);

        return $this->success(['email' => $email], 'Đã gửi mã xác thực đến email hiện tại và email mới.');
    }

    public function verify(Request $request): JsonResponse
    {
        $fields = $request->validate([
            'current_code' => ['required', 'string', 'digits:6'],
            'new_code' => ['required', 'string', 'digits:6'],
        ]);
        $user = $request->user();
        $challenge = $request->session()->get('auth.profile_email');
        if (! $challenge || $challenge['userId'] !== $user->id || $challenge['currentEmail'] !== $user->email
            || $challenge['expiresAt'] <= now()->timestamp) {
            return $this->error('Yêu cầu đổi email đã hết hạn. Vui lòng gửi lại mã.', 409);
        }

        $invalidate = fn () => $request->session()->forget('auth.profile_email');
        foreach (['current_code' => 'currentDigest', 'new_code' => 'newDigest'] as $field => $digest) {
            if (! Otp::isCorrect('profile-email', $challenge[$digest], $fields[$field], $invalidate)) {
                return $this->error('Mã xác thực không đúng hoặc đã hết hiệu lực.', 422, [
                    $field => ['Kiểm tra mã xác thực hoặc yêu cầu mã mới.'],
                ]);
            }
        }

        try {
            $updated = DB::transaction(function () use ($user, $challenge) {
                $updated = $user->newQuery()->whereKey($user->id)->lockForUpdate()->firstOrFail();
                abort_unless($updated->email === $challenge['currentEmail'], 409, 'Email đã thay đổi. Vui lòng gửi lại mã.');
                DB::table('password_reset_tokens')->where('email', $updated->email)->delete();
                $updated->forceFill(['email' => $challenge['email'], 'email_verified_at' => now()])->save();

                return $updated;
            }, 3);
        } catch (UniqueConstraintViolationException) {
            return $this->error('Email mới đã được sử dụng.', 409);
        }

        $invalidate();

        return $this->success($updated->only(['id', 'email']), 'Đã cập nhật email đăng nhập.');
    }
}
