<?php

namespace Tests\Feature;

use App\Mail\VerificationCodeMail;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class CustomerAccountTest extends TestCase
{
    use RefreshDatabase;

    public function test_addresses_are_owned_and_only_one_can_be_default(): void
    {
        $customer = User::factory()->create();
        $this->getJson('/api/auth/addresses')->assertUnauthorized();
        $this->actingAs($customer);
        $fields = ['recipient_name' => 'Nguyễn Văn An', 'phone' => '0901234567', 'street' => '12 Nguyễn Huệ',
            'province' => 'Thành phố Hồ Chí Minh', 'ward' => 'Phường Sài Gòn', 'is_default' => false];
        $first = $this->postJson('/api/auth/addresses', $fields + ['label' => ' Nhà riêng '])
            ->assertOk()->assertJsonMissingPath('data.0.district')->assertJsonPath('data.0.label', 'Nhà riêng')->json('data.0.id');
        $second = $this->postJson('/api/auth/addresses', $fields)->assertOk()->assertJsonPath('data.1.label', null)->json('data.1.id');
        $this->assertDatabaseHas('customer_addresses', ['id' => $first, 'is_default' => true]);
        $this->patchJson("/api/auth/addresses/{$second}/default")->assertOk()->assertJsonPath('data.0.id', $second);
        $this->patchJson("/api/auth/addresses/{$first}", array_replace($fields, ['street' => 'Số 13']))->assertOk();
        $this->assertDatabaseHas('customer_addresses', ['id' => $first, 'is_default' => false, 'street' => 'Số 13', 'label' => 'Nhà riêng']);
        $this->patchJson("/api/auth/addresses/{$first}", $fields + ['label' => 'Sân cầu lông'])
            ->assertOk()->assertJsonPath('data.1.label', 'Sân cầu lông');
        $this->patchJson("/api/auth/addresses/{$first}", $fields + ['label' => str_repeat('a', 33)])
            ->assertUnprocessable()->assertJsonValidationErrors('label');
        $this->patchJson("/api/auth/addresses/{$first}", $fields + ['label' => null])
            ->assertOk()->assertJsonPath('data.1.label', null);
        $this->actingAs(User::factory()->create())->deleteJson("/api/auth/addresses/{$second}")->assertNotFound();
        $this->actingAs($customer)->deleteJson("/api/auth/addresses/{$second}")->assertOk()->assertJsonPath('data.0.id', $first);
        $this->assertDatabaseHas('customer_addresses', ['id' => $first, 'is_default' => true]);
    }

    public function test_profile_fields_persist_and_email_requires_both_codes(): void
    {
        Mail::fake();
        $customer = User::factory()->create(['email' => 'current@example.test']);
        $this->actingAs($customer);
        $this->postJson('/api/auth/profile', ['name' => 'Khách cập nhật', 'phone' => null, 'birthday' => '1999-05-06', 'gender' => 'other'])
            ->assertOk()->assertJsonPath('data.birthday', '1999-05-06');
        $this->postJson('/api/auth/profile/email', ['email' => ' NEW@example.test '])->assertOk();
        $oldCode = Mail::sent(VerificationCodeMail::class, fn ($mail) => $mail->hasTo('current@example.test'))->sole()->code;
        $newCode = Mail::sent(VerificationCodeMail::class, fn ($mail) => $mail->hasTo('new@example.test'))->sole()->code;
        $this->postJson('/api/auth/profile/email/verify', [
            'current_code' => $oldCode === '100000' ? '100001' : '100000', 'new_code' => $newCode,
        ])->assertUnprocessable()->assertJsonValidationErrors('current_code');
        $this->assertSame('current@example.test', $customer->fresh()->email);
        $codes = ['current_code' => $oldCode, 'new_code' => $newCode];
        $this->postJson('/api/auth/profile/email/verify', $codes)->assertOk()->assertJsonPath('data.email', 'new@example.test');
        $this->postJson('/api/auth/profile/email/verify', $codes)->assertConflict();
        $this->assertDatabaseHas('users', ['id' => $customer->id, 'email' => 'new@example.test', 'gender' => 'other']);
    }

    public function test_orders_reorder_and_reviews_respect_ownership_status_and_stock(): void
    {
        $customer = User::factory()->create();
        $other = User::factory()->create();
        $category = Category::create(['name' => 'Vợt', 'slug' => 'vot']);
        $product = Product::create([
            'category_id' => $category->id, 'name' => 'Vợt A', 'slug' => 'vot-a', 'sku' => 'VOT-A',
            'status' => 'active', 'base_price' => 500000, 'stock_quantity' => 2,
        ]);
        $pending = $this->order($customer, 'BS01', 'pending', $product);
        $delivered = $this->order($customer, 'BS02', 'delivered', $product);
        $foreign = $this->order($other, 'BS03', 'delivered', $product);
        $this->actingAs($customer);

        $this->getJson('/api/auth/orders?search=BS')->assertOk()->assertJsonPath('data.orders.total', 2);
        $this->getJson('/api/auth/orders?search='.rawurlencode($product->name))->assertOk()->assertJsonPath('data.orders.total', 2);
        $this->getJson('/api/auth/orders?status=delivered')->assertOk()->assertJsonPath('data.orders.data.0.id', $delivered->id);
        $this->postJson("/api/auth/orders/{$foreign->id}/reorder")->assertNotFound();
        $this->postJson("/api/auth/orders/{$delivered->id}/reorder")->assertOk();
        $this->getJson('/api/auth/cart')->assertOk()->assertJsonPath('data.0.quantity', 2);
        $this->postJson("/api/auth/orders/{$delivered->id}/reorder")->assertConflict();

        $rating = ['rating' => 5, 'comment' => 'Vợt dễ đánh.'];
        $this->postJson("/api/auth/orders/{$pending->id}/reviews/{$product->id}", $rating)->assertUnprocessable();
        $this->postJson("/api/auth/orders/{$foreign->id}/reviews/{$product->id}", $rating)->assertNotFound();
        $this->getJson('/api/auth/reviews')->assertOk()->assertJsonPath('data.total', 1);
        $this->postJson("/api/auth/orders/{$delivered->id}/reviews/{$product->id}", $rating)->assertCreated();
        $this->postJson("/api/auth/orders/{$delivered->id}/reviews/{$product->id}", $rating)->assertConflict();
        $review = $customer->reviews()->firstOrFail();
        $this->patchJson("/api/auth/reviews/{$review->id}", ['rating' => 4, 'comment' => 'Đã cập nhật.'])->assertOk();
        $this->getJson('/api/auth/reviews?tab=written')->assertOk()->assertJsonPath('data.data.0.rating', 4);
        $this->deleteJson("/api/auth/reviews/{$review->id}")->assertOk();
        $this->getJson('/api/auth/reviews')->assertOk()->assertJsonPath('data.total', 1);

        $this->postJson("/api/auth/orders/{$delivered->id}/cancel", ['reason' => 'Lý do khác'])->assertConflict();
        $pending->update(['payment_status' => 'paid']);
        $this->postJson("/api/auth/orders/{$pending->id}/cancel", ['reason' => 'Lý do khác'])->assertConflict();
        $pending->update(['payment_status' => 'unpaid']);
        $this->postJson("/api/auth/orders/{$pending->id}/cancel", ['reason' => 'Lý do khác'])->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $pending->id, 'order_status' => 'cancelled', 'cancellation_reason' => 'Lý do khác']);
    }

    private function order(User $user, string $code, string $status, Product $product): Order
    {
        $order = $user->orders()->create([
            'order_code' => $code, 'order_status' => $status, 'shipping_name' => $user->name, 'shipping_phone' => '0901234567',
            'shipping_address' => '12 Nguyễn Huệ', 'subtotal' => 1500000, 'total_amount' => 1500000,
        ]);
        $order->items()->create([
            'product_id' => $product->id, 'product_name' => $product->name, 'quantity' => 3, 'unit_price' => 500000, 'line_total' => 1500000,
        ]);

        return $order;
    }
}
