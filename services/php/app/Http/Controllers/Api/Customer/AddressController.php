<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AddressController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        return $this->success($this->list($request))->header('Cache-Control', 'no-store');
    }

    public function save(Request $request, ?int $address = null): JsonResponse
    {
        $fields = $request->validate([
            'recipient_name' => ['required', 'string', 'max:100'],
            'label' => ['sometimes', 'nullable', 'string', 'max:32'],
            'phone' => ['required', 'regex:/^(?:0|\+84)[1-9][0-9]{8}$/D'],
            'province' => ['required', 'string', 'max:100'],
            'ward' => ['required', 'string', 'max:100'],
            'street' => ['required', 'string', 'max:255'],
            'is_default' => ['required', 'boolean'],
        ], [
            'required' => 'Vui lòng điền trường này.',
            'label.max' => 'Nhãn địa chỉ tối đa 32 ký tự.',
            'phone.regex' => 'Nhập số điện thoại Việt Nam bắt đầu bằng 0 hoặc +84.',
        ]);

        return $this->mutate($request, function (Builder $addresses) use ($request, $fields, $address) {
            $existing = $address === null ? null : (clone $addresses)->where('id', $address)->first();
            abort_if($address !== null && $existing === null, 404);

            $fields['is_default'] = $fields['is_default'] || $existing?->is_default || ! (clone $addresses)->exists();
            $fields['updated_at'] = now();
            if ($fields['is_default']) {
                (clone $addresses)->where('is_default', true)->update(['is_default' => false]);
            }

            if ($existing) {
                $addresses->where('id', $address)->update($fields);
            } else {
                DB::table('customer_addresses')->insert($fields + ['user_id' => $request->user()->id, 'created_at' => now()]);
            }
        }, 'Đã lưu địa chỉ.');
    }

    public function makeDefault(Request $request, int $address): JsonResponse
    {
        return $this->mutate($request, function (Builder $addresses) use ($address) {
            abort_unless((clone $addresses)->where('id', $address)->exists(), 404);
            (clone $addresses)->where('is_default', true)->update(['is_default' => false]);
            $addresses->where('id', $address)->update(['is_default' => true, 'updated_at' => now()]);
        }, 'Đã đặt địa chỉ mặc định.');
    }

    public function destroy(Request $request, int $address): JsonResponse
    {
        return $this->mutate($request, function (Builder $addresses) use ($address) {
            abort_unless((clone $addresses)->where('id', $address)->delete(), 404);
            if (! (clone $addresses)->where('is_default', true)->exists() && $first = (clone $addresses)->orderBy('id')->value('id')) {
                $addresses->where('id', $first)->update(['is_default' => true, 'updated_at' => now()]);
            }
        }, 'Đã xóa địa chỉ.');
    }

    private function mutate(Request $request, callable $action, string $message): JsonResponse
    {
        $addresses = DB::transaction(function () use ($request, $action) {
            User::whereKey($request->user()->id)->lockForUpdate()->firstOrFail();
            $action($this->addresses($request));

            return $this->list($request);
        }, 3);

        return $this->success($addresses, $message);
    }

    private function list(Request $request)
    {
        return $this->addresses($request)->orderByDesc('is_default')->orderBy('id')
            ->get(['id', 'recipient_name', 'label', 'phone', 'province', 'ward', 'street', 'is_default']);
    }

    private function addresses(Request $request): Builder
    {
        return DB::table('customer_addresses')->where('user_id', $request->user()->id);
    }
}
