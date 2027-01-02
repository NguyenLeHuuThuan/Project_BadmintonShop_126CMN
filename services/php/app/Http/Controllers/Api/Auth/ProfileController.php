<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\PasswordChangeRequest;
use App\Http\Requests\Auth\ProfileUpdateRequest;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class ProfileController extends Controller
{
    use ApiResponse;

    private const AVATAR_MAX_KB = 2048;
    private const AVATAR_MIMES = 'jpg,jpeg,png,webp';

    public function update(ProfileUpdateRequest $request): JsonResponse
    {
        $user = $request->user();
        $user->fill($request->safe()->only(['name', 'phone', 'birthday', 'gender']));
        $user->save();

        return $this->success($this->payload($user), 'Đã cập nhật thông tin cá nhân.');
    }

    public function changePassword(PasswordChangeRequest $request): JsonResponse
    {
        $user = $request->user();
        $user->forceFill([
            'password' => Hash::make($request->validated('password')),
            'remember_token' => Str::random(60),
        ])->save();

        DB::connection(config('session.connection'))->table(config('session.table'))
            ->where('user_id', $user->id)->where('id', '!=', $request->session()->getId())->delete();

        return $this->success($this->payload($user), 'Đổi mật khẩu thành công.');
    }

    public function uploadAvatar(Request $request): JsonResponse
    {
        $request->validate([
            'avatar' => ['required', 'image', 'mimes:'.self::AVATAR_MIMES, 'max:'.self::AVATAR_MAX_KB],
        ]);

        $path = Storage::disk('public')->putFile('avatars', $request->file('avatar'));
        if ($path === false) {
            return $this->error('Không thể lưu ảnh đại diện. Vui lòng thử lại.', 503);
        }

        try {
            $user = $this->replaceAvatar($request->user(), Storage::disk('public')->url($path));
        } catch (Throwable $error) {
            Storage::disk('public')->delete($path);
            throw $error;
        }

        return $this->success($this->payload($user), 'Đã cập nhật ảnh đại diện.');
    }

    public function destroyAvatar(Request $request): JsonResponse
    {
        $user = $this->replaceAvatar($request->user(), null);

        return $this->success($this->payload($user), 'Đã xóa ảnh đại diện.');
    }

    private function payload(User $user): array
    {
        return $user->only(['id', 'name', 'username', 'email', 'phone', 'birthday', 'gender', 'avatar', 'role']);
    }

    private function replaceAvatar(User $account, ?string $url): User
    {
        [$user, $previous] = DB::transaction(function () use ($account, $url) {
            $user = User::whereKey($account->id)->lockForUpdate()->firstOrFail();
            $previous = $user->avatar;
            $user->forceFill(['avatar' => $url])->save();

            return [$user, $previous];
        });
        $prefix = Storage::disk('public')->url('avatars/');
        if (is_string($previous) && str_starts_with($previous, $prefix)) {
            Storage::disk('public')->delete('avatars/'.basename($previous));
        }
        $account->avatar = $user->avatar;
        $account->syncOriginalAttribute('avatar');

        return $user;
    }
}
