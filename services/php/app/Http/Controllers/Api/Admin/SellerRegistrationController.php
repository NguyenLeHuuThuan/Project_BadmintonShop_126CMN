<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RejectSellerRegistrationRequest;
use App\Http\Resources\Admin\AdminSellerRegistrationResource;
use App\Models\SellerRegistration;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class SellerRegistrationController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        $registrations = SellerRegistration::query()
            ->latest('id')
            ->get();

        return $this->success(
            AdminSellerRegistrationResource::collection($registrations),
            'Lấy danh sách hồ sơ đăng ký thành công.'
        );
    }

    public function show(SellerRegistration $registration): JsonResponse
    {
        return $this->success(
            new AdminSellerRegistrationResource($registration),
            'Lấy chi tiết hồ sơ đăng ký thành công.'
        );
    }

    public function approve(SellerRegistration $registration): JsonResponse
    {
        if ($registration->status !== 'pending') {
            return $this->error('Hồ sơ đăng ký này đã được xử lý.', 409);
        }

        DB::transaction(function () use ($registration) {
            $registration->update([
                'status' => 'approved',
                'rejection_reason' => null,
            ]);

            if ($registration->user_id) {
                $user = User::find($registration->user_id);
                if ($user && !$user->isAdmin()) {
                    $user->update(['role' => UserRole::SELLER]);
                }
            }
        });

        $registration->refresh();

        return $this->success(
            new AdminSellerRegistrationResource($registration),
            'Đã duyệt hồ sơ đăng ký người bán.'
        );
    }

    public function reject(
        RejectSellerRegistrationRequest $request,
        SellerRegistration $registration
    ): JsonResponse {
        if ($registration->status !== 'pending') {
            return $this->error('Hồ sơ đăng ký này đã được xử lý.', 409);
        }

        $reason = trim((string) $request->validated('rejection_reason'));

        $registration->update([
            'status' => 'rejected',
            'rejection_reason' => $reason,
        ]);

        return $this->success(
            new AdminSellerRegistrationResource($registration),
            'Đã từ chối hồ sơ đăng ký.'
        );
    }
}