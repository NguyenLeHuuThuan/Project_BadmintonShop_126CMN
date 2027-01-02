<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminCustomerService;
use App\Http\Requests\Admin\StoreCustomerRequest;
use App\Http\Requests\Admin\UpdateCustomerRequest;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminCustomerController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly AdminCustomerService $customerService,
    ) {}

    /**
     * Lấy danh sách khách hàng
     */
    /**
 * Lấy danh sách, tìm kiếm và lọc khách hàng
 */
public function index(Request $request): JsonResponse
{
    $validated = $request->validate([
        'page' => ['sometimes', 'integer', 'min:1'],
        'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        'search' => ['nullable', 'string', 'max:100'],
        'status' => ['nullable', 'in:all,active,locked,inactive'],
    ]);

    $perPage = (int) ($validated['per_page'] ?? 10);
    $search = $validated['search'] ?? null;
    $status = $validated['status'] ?? null;

    $customers = $this->customerService->getCustomers(
        $perPage,
        $search,
        $status
    );

    return $this->success([
        'customers' => $customers->items(),
        'meta' => [
            'current_page' => $customers->currentPage(),
            'per_page' => $customers->perPage(),
            'last_page' => $customers->lastPage(),
            'total' => $customers->total(),
        ],
    ], 'Lấy danh sách khách hàng thành công')
        ->header('Cache-Control', 'no-store');
}
    /**
     * Xem thông tin chi tiết khách hàng.
     */
    public function show(int $id): JsonResponse
    {
        $customer = $this->customerService->getCustomerById($id);

        return $this->success(
            $customer,
            'Lấy thông tin chi tiết khách hàng thành công'
        )->header('Cache-Control', 'no-store');
    }
        /**
     * Thêm khách hàng mới.
     */
    public function store(StoreCustomerRequest $request): JsonResponse
    {
        $customer = $this->customerService->createCustomer(
            $request->validated()
        );

        return $this->success(
            $customer,
            'Thêm khách hàng thành công',
            201
        )->header('Cache-Control', 'no-store');
    }
        /**
     * Cập nhật thông tin khách hàng.
     */
    public function update(
        UpdateCustomerRequest $request,
        int $id
    ): JsonResponse {
        $customer = $this->customerService->updateCustomer(
            $id,
            $request->validated()
        );

        return $this->success(
            $customer,
            'Cập nhật thông tin khách hàng thành công'
        )->header('Cache-Control', 'no-store');
    }
        /**
     * Khóa hoặc mở khóa tài khoản khách hàng.
     */
    public function updateStatus(
        Request $request,
        int $id
    ): JsonResponse {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:active,locked'],
        ], [
            'status.required' => 'Vui lòng chọn trạng thái.',
            'status.in' => 'Trạng thái không hợp lệ.',
        ]);

        $customer = $this->customerService->updateCustomerStatus(
            $id,
            $validated['status']
        );

        $message = $validated['status'] === 'locked'
            ? 'Khóa tài khoản khách hàng thành công'
            : 'Mở khóa tài khoản khách hàng thành công';

        return $this->success(
            $customer,
            $message
        )->header('Cache-Control', 'no-store');
    }
        /**
     * Xóa mềm tài khoản khách hàng.
     */
    public function destroy(int $id): JsonResponse
    {
        $this->customerService->deleteCustomer($id);

        return $this->success(
            null,
            'Xóa khách hàng thành công'
        )->header('Cache-Control', 'no-store');
    }
}