<?php

namespace Tests\Feature;

use App\Mail\VerificationCodeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class SellerEmailTest extends TestCase
{
    use RefreshDatabase;

    private const ENDPOINT = '/api/auth/seller/profile/email';

    public function test_seller_must_confirm_their_password_and_verify_the_new_email(): void
    {
        Mail::fake();
        $seller = User::factory()->create(['role' => 'seller', 'email' => 'seller@example.test', 'password' => 'Seller123Test']);
        $this->actingAs($seller);
        User::factory()->create(['email' => 'taken@example.test']);
        $credentials = ['current_password' => 'Seller123Test'];

        $this->postJson(self::ENDPOINT, ['email' => 'seller@example.test'] + $credentials)->assertJsonValidationErrors('email');
        $this->postJson(self::ENDPOINT, ['email' => 'taken@example.test'] + $credentials)->assertJsonValidationErrors('email');
        $this->postJson(self::ENDPOINT, ['email' => 'new@example.test', 'current_password' => 'Incorrect123'])
            ->assertUnprocessable()->assertJsonValidationErrors('current_password');
        Mail::assertNothingSent();

        $this->postJson(self::ENDPOINT, ['email' => ' NEW@example.test '] + $credentials)
            ->assertOk()->assertJsonPath('data.email', 'new@example.test')->assertJsonStructure(['data' => ['resendAt', 'expiresAt']]);
        Mail::assertSent(VerificationCodeMail::class, fn ($mail) => $mail->hasTo('new@example.test'));
        $this->assertSame('seller@example.test', $seller->fresh()->email);

        $this->postJson(self::ENDPOINT.'/resend')->assertTooManyRequests();
        $this->travel(61)->seconds();
        $this->postJson(self::ENDPOINT.'/resend')->assertOk();
        Mail::assertSentCount(2);
        $code = Mail::sent(VerificationCodeMail::class)->last()->code;
        $this->postJson(self::ENDPOINT.'/verify', ['code' => $code === '100000' ? '100001' : '100000'])
            ->assertUnprocessable()->assertJsonValidationErrors('code');
        $this->postJson(self::ENDPOINT.'/verify', ['code' => $code])->assertOk()->assertJsonPath('data.email', 'new@example.test');
        $this->assertSame('new@example.test', $seller->fresh()->email);
        $this->postJson(self::ENDPOINT.'/verify', ['code' => $code])->assertConflict();

        $this->postJson('/api/auth/logout')->assertOk();
        $this->postJson('/api/auth/login', ['identifier' => 'new@example.test', 'password' => 'Seller123Test'])->assertOk();
        $this->getJson('/api/auth/session')->assertJsonPath('data.user.email', 'new@example.test');
    }

    public function test_email_change_is_restricted_to_sellers_and_store_edits_preserve_login_email(): void
    {
        $this->postJson(self::ENDPOINT)->assertUnauthorized();
        $this->actingAs(User::factory()->create())->postJson(self::ENDPOINT)->assertForbidden();

        $seller = User::factory()->create(['role' => 'seller', 'email' => 'store@example.test']);
        $this->actingAs($seller)->putJson('/api/seller/store', [
            'seller_id' => $seller->id,
            'name' => 'Tên cửa hàng',
            'status' => 'active',
            'email' => 'other@example.test',
        ])->assertOk();

        $this->assertSame('store@example.test', $seller->fresh()->email);
    }
}
