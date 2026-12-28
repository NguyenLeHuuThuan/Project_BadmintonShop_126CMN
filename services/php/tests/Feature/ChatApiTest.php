<?php

namespace Tests\Feature;

use App\Models\Brand;
use App\Models\Category;
use App\Models\ChatMessage;
use App\Models\ChatSession;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChatApiTest extends TestCase
{
    use RefreshDatabase;

    private function seedCatalog(): array
    {
        $racketCat = Category::create(['name' => 'Vợt cầu lông', 'slug' => 'vot-cau-long']);
        $shoeCat = Category::create(['name' => 'Giày cầu lông', 'slug' => 'giay-cau-long']);

        $yonex = Brand::create(['name' => 'Yonex', 'slug' => 'yonex']);
        $victor = Brand::create(['name' => 'Victor', 'slug' => 'victor']);

        $astrox = Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $yonex->id,
            'name' => 'Vợt cầu lông Yonex Astrox 100ZZ Kurenai',
            'slug' => 'vot-yonex-astrox-100zz-kurenai',
            'sku' => 'YNX-AX100ZZ',
            'description' => 'Dòng vợt thiên công cao cấp hỗ trợ smash uy lực.',
            'specifications' => [
                'balance' => 'Nặng đầu',
                'flex' => 'Siêu cứng',
                'play_style' => 'Tấn công mạnh mẽ',
            ],
            'base_price' => 4690000,
            'sale_price' => 4450000,
            'stock_quantity' => 12,
            'thumbnail' => 'https://placehold.co/300x300/astrox',
            'is_featured' => true,
            'status' => 'active',
        ]);

        ProductVariant::create([
            'product_id' => $astrox->id,
            'sku' => 'YNX-AX100ZZ-4UG5',
            'variant_name' => '4U-G5 / Kurenai',
            'weight_grip' => '4U-G5',
            'color' => 'Kurenai',
            'price' => 4450000,
            'stock_quantity' => 12,
            'is_active' => true,
        ]);

        $ryuga = Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $victor->id,
            'name' => 'Vợt cầu lông Victor Thruster Ryuga II',
            'slug' => 'vot-victor-thruster-ryuga-ii',
            'sku' => 'VIC-RYUGA2',
            'description' => 'Vợt tấn công lực đập mạnh.',
            'specifications' => [
                'play_style' => 'Tấn công',
                'balance' => 'Nặng đầu',
            ],
            'base_price' => 3490000,
            'sale_price' => null,
            'stock_quantity' => 8,
            'is_featured' => true,
            'status' => 'active',
        ]);

        $shoe = Product::create([
            'category_id' => $shoeCat->id,
            'brand_id' => $yonex->id,
            'name' => 'Giày cầu lông Yonex Power Cushion 65Z3',
            'slug' => 'giay-yonex-65z3',
            'sku' => 'YNX-SHB65Z3',
            'description' => 'Đệm êm chân chống trượt.',
            'specifications' => [
                'cushion' => 'Power Cushion+',
            ],
            'base_price' => 2850000,
            'sale_price' => 2690000,
            'stock_quantity' => 20,
            'is_featured' => true,
            'status' => 'active',
        ]);

        $draft = Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $yonex->id,
            'name' => 'Vợt Yonex Nháp Nội Bộ',
            'slug' => 'vot-yonex-nhap',
            'sku' => 'YNX-DRAFT',
            'description' => 'Vợt tấn công bản nháp chưa bán.',
            'base_price' => 3900000,
            'stock_quantity' => 5,
            'status' => 'draft',
        ]);

        return [$astrox, $ryuga, $shoe, $draft];
    }

    public function test_unauthenticated_guest_cannot_access_any_chat_endpoint(): void
    {
        $this->getJson('/api/chat/health')->assertUnauthorized();
        $this->getJson('/api/chat/sessions')->assertUnauthorized();
        $this->getJson('/api/chat/sessions/fake-token/messages')->assertUnauthorized();
        $this->postJson('/api/chat/messages', ['message' => 'Xin chào'])->assertUnauthorized();
        $this->deleteJson('/api/chat/sessions/fake-token')->assertUnauthorized();
    }

    public function test_authenticated_user_receives_ai_reply_with_real_mysql_product_recommendations(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        [$astrox, , , $draft] = $this->seedCatalog();
        $user = User::factory()->create();

        $capturedPayload = null;
        Http::fake([
            'http://ai-test.local:8001/api/chat' => function (HttpRequest $request) use (&$capturedPayload) {
                $capturedPayload = $request->data();

                return Http::response([
                    'answer' => 'Gợi ý bạn Yonex Astrox 100ZZ Kurenai giá 4.450.000 VNĐ.',
                    'route' => 'LOCAL',
                    'model_used' => 'tro-ly-it',
                    'reason' => 'Chạy tại Local',
                    'best_rag_score' => 0.72,
                    'sources' => [['source' => 'cam_nang_chon_vot.md', 'score' => 0.72]],
                    'latency_s' => 1.24,
                ], 200);
            },
        ]);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/chat/messages', [
            'message' => 'Tư vấn vợt tấn công Yonex dưới 4.5 triệu',
            'mode' => 'auto',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user_message.sender', 'user')
            ->assertJsonPath('data.assistant_message.sender', 'assistant')
            ->assertJsonPath('data.assistant_message.metadata.route', 'LOCAL')
            ->assertJsonPath('data.assistant_message.metadata.model_used', 'tro-ly-it');

        $recommended = $response->json('data.assistant_message.metadata.recommended_products');
        $this->assertIsArray($recommended);
        $this->assertNotEmpty($recommended);
        $this->assertSame($astrox->id, $recommended[0]['id']);

        $recommendedIds = array_column($recommended, 'id');
        $this->assertNotContains($draft->id, $recommendedIds);

        $this->assertNotNull($capturedPayload);
        $this->assertArrayHasKey('product_context', $capturedPayload);
        $this->assertStringContainsString('Yonex Astrox 100ZZ Kurenai', $capturedPayload['product_context']);
        $this->assertStringNotContainsString('Nháp Nội Bộ', $capturedPayload['product_context']);

        $this->assertDatabaseCount('chat_sessions', 1);
        $this->assertDatabaseCount('chat_messages', 2);
        $this->assertDatabaseHas('chat_sessions', ['user_id' => $user->id]);
    }

    public function test_multi_turn_session_forwards_previous_history_and_lists_messages(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $this->seedCatalog();
        $user = User::factory()->create();

        $payloads = [];
        Http::fake([
            'http://ai-test.local:8001/api/chat' => function (HttpRequest $request) use (&$payloads) {
                $payloads[] = $request->data();

                return Http::response([
                    'answer' => 'Phản hồi lượt '.count($payloads),
                    'route' => 'LOCAL',
                    'model_used' => 'qwen2.5:3b',
                    'reason' => 'Test',
                    'best_rag_score' => 0.65,
                    'sources' => [],
                    'latency_s' => 0.8,
                ], 200);
            },
        ]);

        Sanctum::actingAs($user);

        $first = $this->postJson('/api/chat/messages', [
            'message' => 'Xin chào shop',
        ])->assertOk();

        $token = $first->json('data.session.session_token');
        $this->assertNotEmpty($token);

        $this->postJson('/api/chat/messages', [
            'message' => 'Shop có vợt Yonex nào?',
            'session_token' => $token,
        ])->assertOk();

        $this->assertCount(2, $payloads);
        $this->assertSame([], $payloads[0]['history']);
        $this->assertCount(2, $payloads[1]['history']);
        $this->assertSame('user', $payloads[1]['history'][0]['role']);
        $this->assertSame('Xin chào shop', $payloads[1]['history'][0]['content']);
        $this->assertSame('assistant', $payloads[1]['history'][1]['role']);
        $this->assertSame('Phản hồi lượt 1', $payloads[1]['history'][1]['content']);

        $this->getJson('/api/chat/sessions')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.session_token', $token)
            ->assertJsonPath('data.0.messages_count', 4);

        $this->getJson("/api/chat/sessions/{$token}/messages")
            ->assertOk()
            ->assertJsonCount(4, 'data.messages');
    }

    public function test_privacy_and_pure_policy_query_omits_product_recommendations(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $this->seedCatalog();
        $user = User::factory()->create();

        $payloads = [];
        Http::fake([
            'http://ai-test.local:8001/api/chat' => function (HttpRequest $request) use (&$payloads) {
                $payloads[] = $request->data();

                return Http::response([
                    'answer' => 'Phản hồi an toàn.',
                    'route' => 'LOCAL',
                    'model_used' => 'tro-ly-it',
                    'reason' => 'Khóa bảo mật / chính sách',
                    'best_rag_score' => 0.6,
                    'sources' => [],
                    'latency_s' => 0.5,
                ], 200);
            },
        ]);

        Sanctum::actingAs($user);

        $resPrivacy = $this->postJson('/api/chat/messages', [
            'message' => 'Doanh thu hôm nay bao nhiêu?',
        ])->assertOk();
        $this->assertSame([], $resPrivacy->json('data.assistant_message.metadata.recommended_products'));

        $resPolicy = $this->postJson('/api/chat/messages', [
            'message' => 'Chính sách bảo hành vợt của shop?',
        ])->assertOk();
        $this->assertSame([], $resPolicy->json('data.assistant_message.metadata.recommended_products'));

        $this->assertArrayNotHasKey('product_context', $payloads[0]);
        $this->assertArrayNotHasKey('product_context', $payloads[1]);
    }

    public function test_user_cannot_access_or_delete_another_users_chat_session(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $session = ChatSession::create([
            'user_id' => $userA->id,
            'session_token' => 'session-of-user-a',
            'title' => 'Tư vấn riêng của A',
        ]);
        ChatMessage::create([
            'chat_session_id' => $session->id,
            'sender' => 'user',
            'message' => 'Bí mật của A',
        ]);

        Sanctum::actingAs($userB);

        $this->getJson('/api/chat/sessions/session-of-user-a/messages')->assertNotFound();
        $this->postJson('/api/chat/messages', [
            'message' => 'Gửi ké',
            'session_token' => 'session-of-user-a',
        ])->assertNotFound();
        $this->deleteJson('/api/chat/sessions/session-of-user-a')->assertNotFound();

        $this->assertDatabaseHas('chat_sessions', ['id' => $session->id]);
    }

    public function test_validation_errors_and_rate_limit_anti_spam(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $user = User::factory()->create();
        RateLimiter::clear('chat:send:'.$user->id);

        Http::fake([
            'http://ai-test.local:8001/api/chat' => Http::response([
                'answer' => 'OK',
                'route' => 'LOCAL',
                'model_used' => 'tro-ly-it',
                'sources' => [],
                'latency_s' => 0.1,
            ], 200),
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/chat/messages', ['message' => '   '])->assertStatus(422);
        $this->postJson('/api/chat/messages', ['message' => 'Hi', 'mode' => 'invalid'])->assertStatus(422);

        for ($i = 1; $i <= 15; $i++) {
            $this->postJson('/api/chat/messages', ['message' => "Tin số {$i}"])->assertOk();
        }

        $this->postJson('/api/chat/messages', ['message' => 'Tin spam số 16'])
            ->assertStatus(429)
            ->assertHeader('Retry-After');
    }

    public function test_unavailable_ai_service_returns_503_without_orphaned_messages(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $user = User::factory()->create();

        Http::fake([
            'http://ai-test.local:8001/api/chat' => Http::response([
                'detail' => 'Không kết nối được Ollama Local.',
            ], 503),
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/chat/messages', [
            'message' => 'Gợi ý vợt cầu lông',
        ])->assertStatus(503)
            ->assertJsonPath('success', false);

        $this->assertDatabaseCount('chat_sessions', 0);
        $this->assertDatabaseCount('chat_messages', 0);
    }

    public function test_health_endpoint_reports_online_and_offline_states(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        Http::fakeSequence('http://ai-test.local:8001/health')
            ->push([
                'status' => 'ok',
                'local_model' => 'tro-ly-it',
                'local_fallback_model' => 'qwen2.5:3b',
                'embed_model' => 'bge-m3',
                'cloud_model' => null,
                'indexed_chunks' => 12,
            ], 200)
            ->push('Server error', 500);

        $this->getJson('/api/chat/health')
            ->assertOk()
            ->assertJsonPath('data.status', 'online')
            ->assertJsonPath('data.local_model', 'tro-ly-it')
            ->assertJsonPath('data.indexed_chunks', 12);

        $this->getJson('/api/chat/health')
            ->assertOk()
            ->assertJsonPath('data.status', 'offline');
    }
}
