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
use Illuminate\Support\Facades\Cache;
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

    public function test_image_with_text_forwards_base64_and_matches_mysql_products_via_vision_analysis(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        [$astrox] = $this->seedCatalog();
        $user = User::factory()->create();
        $tinyPngDataUri = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=';

        $capturedPayload = null;
        Http::fake([
            'http://ai-test.local:8001/api/chat' => function (HttpRequest $request) use (&$capturedPayload) {
                $capturedPayload = $request->data();

                return Http::response([
                    'answer' => 'Trong ảnh là vợt Yonex Astrox 100ZZ Kurenai. Shop hiện có sẵn với giá 4.450.000 VNĐ.',
                    'route' => 'CLOUD',
                    'model_used' => 'qwen/qwen3.8-27b',
                    'reason' => 'Có kết quả nhận diện ảnh Vision',
                    'best_rag_score' => 0.78,
                    'sources' => [['source' => 'cam_nang_chon_vot.md', 'score' => 0.78]],
                    'latency_s' => 2.1,
                    'vision_analysis' => [
                        'product_type' => 'vợt cầu lông',
                        'brand' => 'Yonex',
                        'model_name' => 'Astrox 100ZZ Kurenai',
                        'appearance' => 'Màu đỏ đen',
                        'condition' => 'nguyên vẹn',
                        'summary' => 'Vợt cầu lông Yonex Astrox 100ZZ màu Kurenai.',
                        'search_keywords' => 'Yonex Astrox 100ZZ Kurenai vợt tấn công',
                    ],
                ], 200);
            },
        ]);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/chat/messages', [
            'message' => 'Mẫu trong ảnh bên shop có bán không?',
            'mode' => 'auto',
            'image_base64' => $tinyPngDataUri,
            'image_mime_type' => 'image/png',
        ])->assertOk();

        $this->assertSame($tinyPngDataUri, $capturedPayload['image_base64'] ?? null);
        $this->assertSame('image/png', $capturedPayload['image_mime_type'] ?? null);
        $this->assertArrayHasKey('product_context', $capturedPayload);
        $this->assertSame($astrox->id, $response->json('data.assistant_message.metadata.recommended_products.0.id'));
        $this->assertTrue((bool) $response->json('data.user_message.metadata.has_image'));
        $this->assertFalse((bool) $response->json('data.user_message.metadata.is_image_only'));
        $this->assertSame($tinyPngDataUri, $response->json('data.user_message.metadata.image_data_url'));
    }

    public function test_image_only_message_succeeds_without_text(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $this->seedCatalog();
        $user = User::factory()->create();
        $tinyJpegDataUri = 'data:image/jpeg;base64,'.base64_encode('fake-jpeg-bytes');

        $capturedPayload = null;
        Http::fake([
            'http://ai-test.local:8001/api/chat' => function (HttpRequest $request) use (&$capturedPayload) {
                $capturedPayload = $request->data();

                return Http::response([
                    'answer' => 'Mình nhận thấy đôi giày Yonex Power Cushion 65Z3.',
                    'route' => 'CLOUD',
                    'model_used' => 'qwen/qwen3.8-27b',
                    'sources' => [],
                    'latency_s' => 1.9,
                    'vision_analysis' => [
                        'product_type' => 'giày cầu lông',
                        'brand' => 'Yonex',
                        'model_name' => '65Z3',
                        'search_keywords' => 'giày cầu lông Yonex 65Z3',
                    ],
                ], 200);
            },
        ]);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/chat/messages', [
            'message' => '',
            'mode' => 'cloud',
            'image_base64' => $tinyJpegDataUri,
        ])->assertOk();

        $this->assertSame('', $capturedPayload['message'] ?? null);
        $this->assertSame($tinyJpegDataUri, $capturedPayload['image_base64'] ?? null);
        $this->assertTrue((bool) $response->json('data.user_message.metadata.is_image_only'));
        $this->assertSame('Tìm kiếm sản phẩm bằng hình ảnh', $response->json('data.session.title'));
        $this->assertDatabaseCount('chat_sessions', 1);
        $this->assertDatabaseCount('chat_messages', 2);
    }

    public function test_image_validation_rejects_empty_both_invalid_mime_and_oversized_image(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/chat/messages', [
            'message' => '   ',
        ])->assertStatus(422);

        $this->postJson('/api/chat/messages', [
            'message' => 'Xem ảnh này',
            'image_base64' => 'data:image/gif;base64,'.base64_encode('gif'),
        ])->assertStatus(422);

        $this->postJson('/api/chat/messages', [
            'message' => 'Xem ảnh thuần thiếu mime',
            'image_base64' => base64_encode('raw-image-bytes'),
        ])->assertStatus(422);

        $oversized = 'data:image/jpeg;base64,'.base64_encode(str_repeat('A', 2_700_000));
        $this->postJson('/api/chat/messages', [
            'message' => 'Ảnh quá lớn',
            'image_base64' => $oversized,
        ])->assertStatus(422);
    }

    public function test_image_in_local_mode_returns_friendly_200_response(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $user = User::factory()->create();
        $tinyPngDataUri = 'data:image/png;base64,'.base64_encode('png');

        Http::fake([
            'http://ai-test.local:8001/api/chat' => Http::response([
                'answer' => 'Hiện mình đang ở chế độ Nhanh (Nội bộ) nên chưa xem trực tiếp được hình ảnh. Bạn nhắn tên hãng hoặc mô tả ngắn để mình hỗ trợ ngay nhé.',
                'route' => 'LOCAL',
                'model_used' => 'tro-ly-it',
                'reason' => 'Chế độ Local không hỗ trợ đọc ảnh trực tiếp',
                'best_rag_score' => 0.0,
                'sources' => [],
                'vision_analysis' => null,
                'latency_s' => 0.05,
            ], 200),
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/chat/messages', [
            'message' => '',
            'mode' => 'local',
            'image_base64' => $tinyPngDataUri,
        ])->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.assistant_message.metadata.route', 'LOCAL');
    }

    public function test_multi_category_query_groups_catalog_and_syncs_exact_cards_per_group(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $racketCat = Category::create(['name' => 'Vợt cầu lông', 'slug' => 'vot-cau-long']);
        $shoeCat = Category::create(['name' => 'Giày cầu lông', 'slug' => 'giay-cau-long']);
        Category::create(['name' => 'Bao vợt & Balo', 'slug' => 'bao-vot-balo']);
        $accessoryCat = Category::create(['name' => 'Phụ kiện cầu lông', 'slug' => 'phu-kien-cau-long']);

        $yonex = Brand::create(['name' => 'Yonex', 'slug' => 'yonex']);
        $victor = Brand::create(['name' => 'Victor', 'slug' => 'victor']);
        $lining = Brand::create(['name' => 'Li-Ning', 'slug' => 'li-ning']);

        $astrox = Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $yonex->id,
            'name' => 'Vợt cầu lông Yonex Astrox 100ZZ Kurenai',
            'slug' => 'vot-astrox-100zz',
            'sku' => 'YNX-100ZZ',
            'base_price' => 4690000,
            'sale_price' => 4450000,
            'stock_quantity' => 18,
            'status' => 'active',
        ]);
        $nanoflare = Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $yonex->id,
            'name' => 'Vợt cầu lông Yonex Nanoflare 1000Z',
            'slug' => 'vot-nanoflare-1000z',
            'sku' => 'YNX-1000Z',
            'base_price' => 4550000,
            'sale_price' => 4290000,
            'stock_quantity' => 12,
            'status' => 'active',
        ]);
        Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $lining->id,
            'name' => 'Vợt cầu lông Li-Ning Halbertec 8000',
            'slug' => 'vot-halbertec-8000',
            'sku' => 'LN-HBT8000',
            'base_price' => 3850000,
            'sale_price' => 3650000,
            'stock_quantity' => 20,
            'status' => 'active',
        ]);
        Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $victor->id,
            'name' => 'Vợt cầu lông Victor Thruster Ryuga II',
            'slug' => 'vot-ryuga-ii',
            'sku' => 'VIC-RYUGA2',
            'base_price' => 3490000,
            'stock_quantity' => 15,
            'status' => 'active',
        ]);

        $shoeYonex = Product::create([
            'category_id' => $shoeCat->id,
            'brand_id' => $yonex->id,
            'name' => 'Giày cầu lông Yonex Power Cushion 65Z3',
            'slug' => 'giay-65z3',
            'sku' => 'YNX-65Z3',
            'base_price' => 2850000,
            'sale_price' => 2690000,
            'stock_quantity' => 30,
            'status' => 'active',
        ]);
        $shoeVictor = Product::create([
            'category_id' => $shoeCat->id,
            'brand_id' => $victor->id,
            'name' => 'Giày cầu lông Victor A970 NitroLite',
            'slug' => 'giay-a970',
            'sku' => 'VIC-A970',
            'base_price' => 2450000,
            'sale_price' => 2290000,
            'stock_quantity' => 2,
            'status' => 'active',
        ]);
        $stringCombo = Product::create([
            'category_id' => $accessoryCat->id,
            'brand_id' => $yonex->id,
            'name' => 'Combo 10 bộ cước đan vợt Yonex BG65 Titanium',
            'slug' => 'cuoc-bg65ti',
            'sku' => 'YNX-BG65TI',
            'base_price' => 1350000,
            'sale_price' => 1250000,
            'stock_quantity' => 4,
            'status' => 'active',
        ]);

        $capturedPayload = null;
        Http::fake([
            'http://ai-test.local:8001/api/chat' => function (HttpRequest $request) use (&$capturedPayload) {
                $capturedPayload = $request->data();

                return Http::response([
                    'answer' => "Gợi ý đúng 2 mẫu mỗi nhóm đang có hàng:\n"
                        ."Vợt cao cấp nhất:\n"
                        ."- Vợt cầu lông Yonex Astrox 100ZZ Kurenai (4.450.000 VNĐ)\n"
                        ."- Vợt cầu lông Yonex Nanoflare 1000Z (4.290.000 VNĐ)\n"
                        ."Balo: Hiện shop chưa có sẵn balo trong kho. Bạn nên ưu tiên ngăn cách nhiệt và chất liệu chống thấm.\n"
                        ."Giày sân bê tông:\n"
                        ."- Giày cầu lông Yonex Power Cushion 65Z3 (2.690.000 VNĐ)\n"
                        ."- Giày cầu lông Victor A970 NitroLite (2.290.000 VNĐ)",
                    'route' => 'CLOUD',
                    'model_used' => 'qwen/qwen3.8-27b',
                    'sources' => [],
                    'latency_s' => 1.5,
                ], 200);
            },
        ]);

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/chat/messages', [
            'message' => 'Bây giờ tôi sẽ chọn các phụ kiện từ vợt (hàng cao cấp nhất), Balo (loại rẻ trung bình...), giày phù hợp cho sân bê tông và đưa ra duy nhất 2 sản phẩm cho mỗi điều kiện',
        ])->assertOk();

        $ctx = (string) ($capturedPayload['product_context'] ?? '');
        $this->assertStringContainsString('Tối đa 2 sản phẩm', $ctx);
        $this->assertStringContainsString('[Nhóm: Vợt cầu lông (sắp xếp ưu tiên cao cấp/giá cao nhất trước)]', $ctx);
        $this->assertStringContainsString('[Nhóm: Bao vợt & Balo]', $ctx);
        $this->assertStringContainsString('chưa có sản phẩm nào đang bán', $ctx);
        $this->assertStringContainsString('[Nhóm: Giày cầu lông', $ctx);
        $this->assertStringNotContainsString('BG65 Titanium', $ctx);
        $this->assertLessThan(
            strpos($ctx, 'Nanoflare 1000Z'),
            strpos($ctx, 'Astrox 100ZZ Kurenai')
        );

        $recommended = $response->json('data.assistant_message.metadata.recommended_products');
        $this->assertCount(4, $recommended);
        $this->assertSame(
            [$astrox->id, $nanoflare->id, $shoeYonex->id, $shoeVictor->id],
            array_column($recommended, 'id')
        );
        $this->assertNotContains($stringCombo->id, array_column($recommended, 'id'));
    }

    public function test_requested_limit_caps_cards_even_if_ai_mentions_more_products(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $racketCat = Category::create(['name' => 'Vợt cầu lông', 'slug' => 'vot-cau-long']);
        $yonex = Brand::create(['name' => 'Yonex', 'slug' => 'yonex']);
        $lining = Brand::create(['name' => 'Li-Ning', 'slug' => 'li-ning']);

        $astrox = Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $yonex->id,
            'name' => 'Vợt cầu lông Yonex Astrox 100ZZ Kurenai',
            'slug' => 'vot-100zz',
            'sku' => 'YNX-100ZZ',
            'base_price' => 4450000,
            'stock_quantity' => 5,
            'status' => 'active',
        ]);
        $nanoflare = Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $yonex->id,
            'name' => 'Vợt cầu lông Yonex Nanoflare 1000Z',
            'slug' => 'vot-1000z',
            'sku' => 'YNX-1000Z',
            'base_price' => 4290000,
            'stock_quantity' => 5,
            'status' => 'active',
        ]);
        Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $lining->id,
            'name' => 'Vợt cầu lông Li-Ning Halbertec 8000',
            'slug' => 'vot-hbt8000',
            'sku' => 'LN-8000',
            'base_price' => 3650000,
            'stock_quantity' => 5,
            'status' => 'active',
        ]);

        Http::fake([
            'http://ai-test.local:8001/api/chat' => Http::response([
                'answer' => 'Bạn có thể xem Yonex Astrox 100ZZ Kurenai, Yonex Nanoflare 1000Z hoặc Li-Ning Halbertec 8000.',
                'route' => 'CLOUD',
                'model_used' => 'qwen/qwen3.8-27b',
                'sources' => [],
                'latency_s' => 1.0,
            ], 200),
        ]);

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/chat/messages', [
            'message' => 'Gợi ý duy nhất 2 mẫu vợt cao cấp nhất',
        ])->assertOk();

        $recommended = $response->json('data.assistant_message.metadata.recommended_products');
        $this->assertCount(2, $recommended);
        $this->assertSame([$astrox->id, $nanoflare->id], array_column($recommended, 'id'));
    }

    public function test_out_of_stock_category_with_generic_answer_returns_empty_cards(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $racketCat = Category::create(['name' => 'Vợt cầu lông', 'slug' => 'vot-cau-long']);
        Category::create(['name' => 'Bao vợt & Balo', 'slug' => 'bao-vot-balo']);
        $yonex = Brand::create(['name' => 'Yonex', 'slug' => 'yonex']);

        Product::create([
            'category_id' => $racketCat->id,
            'brand_id' => $yonex->id,
            'name' => 'Vợt cầu lông Yonex Astrox 100ZZ Kurenai',
            'slug' => 'vot-100zz-only',
            'sku' => 'YNX-100ZZ',
            'base_price' => 4450000,
            'stock_quantity' => 5,
            'status' => 'active',
        ]);

        Http::fake([
            'http://ai-test.local:8001/api/chat' => Http::response([
                'answer' => 'Hiện shop chưa có sẵn balo cầu lông. Bạn nên chọn balo có ngăn giày riêng và vải chống thấm.',
                'route' => 'LOCAL',
                'model_used' => 'tro-ly-it',
                'sources' => [],
                'latency_s' => 0.5,
            ], 200),
        ]);

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/chat/messages', [
            'message' => 'Gợi ý 2 mẫu balo giá rẻ trung bình',
        ])->assertOk();

        $this->assertSame([], $response->json('data.assistant_message.metadata.recommended_products'));
    }

    public function test_unverified_inactive_and_banned_users_are_blocked_on_all_chat_endpoints(): void
    {
        $invalidUsers = [
            User::factory()->create(['email_verified_at' => null, 'status' => 'active']),
            User::factory()->create(['email_verified_at' => now(), 'status' => 'inactive']),
            User::factory()->create(['email_verified_at' => now(), 'status' => 'banned']),
        ];

        Http::fake();

        foreach ($invalidUsers as $user) {
            Sanctum::actingAs($user);

            $this->getJson('/api/chat/health')->assertForbidden();
            $this->getJson('/api/chat/sessions')->assertForbidden();
            $this->getJson('/api/chat/sessions/fake-token-123/messages')->assertForbidden();
            $this->postJson('/api/chat/messages', ['message' => 'Xin chào'])->assertForbidden();
            $this->deleteJson('/api/chat/sessions/fake-token-123')->assertForbidden();
        }

        Http::assertNothingSent();
    }

    public function test_laravel_forwards_internal_secret_and_isolated_chat_uid_headers(): void
    {
        config([
            'services.fastapi.url' => 'http://ai-test.local:8001',
            'services.chatbot.internal_secret' => 'super-secret-internal-key',
            'services.chatbot.id_salt' => 'test-hmac-salt-value',
        ]);

        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $capturedHeaders = [];
        Http::fake([
            'http://ai-test.local:8001/*' => function (HttpRequest $request) use (&$capturedHeaders) {
                $capturedHeaders[] = [
                    'url' => $request->url(),
                    'secret' => $request->header('X-Internal-Secret')[0] ?? null,
                    'uid' => $request->header('X-Chat-Uid')[0] ?? null,
                ];

                if (str_ends_with($request->url(), '/health')) {
                    return Http::response([
                        'ok' => true,
                        'status' => 'ok',
                        'local_model' => 'tro-ly-it',
                        'indexed_chunks' => 5,
                    ], 200);
                }

                return Http::response([
                    'ok' => true,
                    'reply' => 'Xin chào bạn!',
                    'error_code' => null,
                    'route' => 'LOCAL',
                    'model_used' => 'tro-ly-it',
                    'sources' => [],
                    'latency_s' => 0.2,
                ], 200);
            },
        ]);

        $expectedUidA = 'usr_'.substr(hash_hmac('sha256', (string) $userA->id, 'test-hmac-salt-value'), 0, 24);
        $expectedUidB = 'usr_'.substr(hash_hmac('sha256', (string) $userB->id, 'test-hmac-salt-value'), 0, 24);

        Sanctum::actingAs($userA);
        $this->getJson('/api/chat/health')->assertOk()->assertJsonPath('data.status', 'online');
        $this->postJson('/api/chat/messages', ['message' => 'Xin chào A'])->assertOk();

        Sanctum::actingAs($userB);
        $this->postJson('/api/chat/messages', ['message' => 'Xin chào B'])->assertOk();

        $this->assertCount(3, $capturedHeaders);
        foreach ($capturedHeaders as $entry) {
            $this->assertSame('super-secret-internal-key', $entry['secret']);
            $this->assertMatchesRegularExpression('/^usr_[a-f0-9]{24}$/', (string) $entry['uid']);
        }
        $this->assertSame($expectedUidA, $capturedHeaders[0]['uid']);
        $this->assertSame($expectedUidA, $capturedHeaders[1]['uid']);
        $this->assertSame($expectedUidB, $capturedHeaders[2]['uid']);
        $this->assertNotSame($expectedUidA, $expectedUidB);
    }

    public function test_message_length_history_truncation_image_limit_and_svg_spoofing_are_enforced(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $user = User::factory()->create();

        $session = ChatSession::create([
            'user_id' => $user->id,
            'session_token' => 'valid-session_token-01',
            'title' => 'Test truncation',
        ]);
        ChatMessage::create([
            'chat_session_id' => $session->id,
            'sender' => 'user',
            'message' => str_repeat('a', 1500),
        ]);
        ChatMessage::create([
            'chat_session_id' => $session->id,
            'sender' => 'assistant',
            'message' => str_repeat('b', 1200),
        ]);

        $capturedPayload = null;
        Http::fake([
            'http://ai-test.local:8001/api/chat' => function (HttpRequest $request) use (&$capturedPayload) {
                $capturedPayload = $request->data();

                return Http::response([
                    'ok' => true,
                    'reply' => 'OK',
                    'error_code' => null,
                    'route' => 'LOCAL',
                    'model_used' => 'tro-ly-it',
                    'sources' => [],
                    'latency_s' => 0.1,
                ], 200);
            },
        ]);

        Sanctum::actingAs($user);

        // Chặn message > 2000 ký tự
        $this->postJson('/api/chat/messages', [
            'message' => str_repeat('x', 2001),
        ])->assertStatus(422);

        // Chặn ảnh > 2.5MB
        $this->postJson('/api/chat/messages', [
            'message' => 'Ảnh vượt ngưỡng 2.5MB',
            'image_base64' => 'data:image/jpeg;base64,'.base64_encode(str_repeat('Z', 2_621_441)),
        ])->assertStatus(422);

        // Chặn payload SVG/HTML/PHP giả mạo MIME image/png
        foreach (['<svg onload=alert(1)>', '<!DOCTYPE html><script>x</script>', '<?php echo 1; ?>'] as $bad) {
            $this->postJson('/api/chat/messages', [
                'message' => 'Thử giả mạo ảnh',
                'image_base64' => 'data:image/png;base64,'.base64_encode($bad),
            ])->assertStatus(422);
        }

        // Chặn session_token chứa ký tự lạ
        $this->postJson('/api/chat/messages', [
            'message' => 'Test token',
            'session_token' => '../admin;drop',
        ])->assertStatus(422);

        // Lịch sử gửi sang FastAPI phải được cắt tối đa 800 ký tự / tin
        $this->postJson('/api/chat/messages', [
            'message' => 'Tiếp tục',
            'session_token' => $session->session_token,
        ])->assertOk();

        $this->assertNotNull($capturedPayload);
        $this->assertCount(2, $capturedPayload['history']);
        $this->assertSame(800, mb_strlen($capturedPayload['history'][0]['content']));
        $this->assertSame(800, mb_strlen($capturedPayload['history'][1]['content']));
    }

    public function test_vision_daily_quota_blocks_extra_images_while_allowing_text_messages(): void
    {
        config([
            'services.fastapi.url' => 'http://ai-test.local:8001',
            'services.chatbot.vision_daily_limit' => 2,
        ]);

        $user = User::factory()->create();
        RateLimiter::clear('chat:send:'.$user->id);
        RateLimiter::clear('chat:vision:daily:'.$user->id.':'.now()->format('Y-m-d'));

        Http::fake([
            'http://ai-test.local:8001/api/chat' => Http::response([
                'ok' => true,
                'reply' => 'Đã nhận diện sản phẩm.',
                'error_code' => null,
                'route' => 'CLOUD',
                'model_used' => 'qwen/qwen3.8-27b',
                'sources' => [],
                'latency_s' => 0.3,
            ], 200),
        ]);

        Sanctum::actingAs($user);
        $img = 'data:image/jpeg;base64,'.base64_encode('valid-test-jpeg-bytes');

        $this->postJson('/api/chat/messages', ['message' => 'Ảnh 1', 'image_base64' => $img])->assertOk();
        $this->postJson('/api/chat/messages', ['message' => 'Ảnh 2', 'image_base64' => $img])->assertOk();
        $this->postJson('/api/chat/messages', ['message' => 'Ảnh 3', 'image_base64' => $img])
            ->assertStatus(429)
            ->assertHeader('Retry-After');

        // Tin nhắn văn bản thuần vẫn hoạt động bình thường
        $this->postJson('/api/chat/messages', ['message' => 'Hỏi bằng chữ bình thường'])->assertOk();
    }

    public function test_inflight_cache_lock_prevents_concurrent_requests_for_same_user(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $user = User::factory()->create();
        RateLimiter::clear('chat:send:'.$user->id);

        Http::fake([
            'http://ai-test.local:8001/api/chat' => Http::response([
                'ok' => true,
                'reply' => 'Phản hồi xong.',
                'error_code' => null,
                'route' => 'LOCAL',
                'model_used' => 'tro-ly-it',
                'sources' => [],
                'latency_s' => 0.1,
            ], 200),
        ]);

        Sanctum::actingAs($user);

        $lock = Cache::lock('chat:inflight:'.$user->id, 60);
        $this->assertTrue($lock->get());

        try {
            $this->postJson('/api/chat/messages', ['message' => 'Gửi trùng lúc'])
                ->assertStatus(429)
                ->assertHeader('Retry-After');
            Http::assertNothingSent();
        } finally {
            $lock->release();
        }

        $this->postJson('/api/chat/messages', ['message' => 'Gửi sau khi nhả lock'])->assertOk();
    }

    public function test_standardized_fastapi_response_and_error_envelope_are_handled_safely(): void
    {
        config(['services.fastapi.url' => 'http://ai-test.local:8001']);
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        Http::fakeSequence('http://ai-test.local:8001/api/chat')
            ->push([
                'ok' => true,
                'reply' => 'Phản hồi theo chuẩn envelope mới.',
                'error_code' => null,
                'route' => 'LOCAL',
                'model_used' => 'tro-ly-it',
                'sources' => [],
                'latency_s' => 0.2,
            ], 200)
            ->push([
                'ok' => false,
                'reply' => 'Trợ lý tạm thời gặp sự cố xử lý.',
                'error_code' => 'INTERNAL_ERROR',
            ], 500)
            ->push([
                'ok' => false,
                'reply' => 'Dịch vụ AI tạm thời không khả dụng.',
                'error_code' => 'GUARD_UNAVAILABLE',
            ], 200);

        $this->postJson('/api/chat/messages', ['message' => 'Tin chuẩn mới'])
            ->assertOk()
            ->assertJsonPath('data.assistant_message.message', 'Phản hồi theo chuẩn envelope mới.');

        $this->postJson('/api/chat/messages', ['message' => 'Gặp lỗi 500'])
            ->assertStatus(503)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Trợ lý tạm thời gặp sự cố xử lý.');

        $this->postJson('/api/chat/messages', ['message' => 'Envelope ok=false'])
            ->assertStatus(503)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Dịch vụ AI tạm thời không khả dụng.');

        $this->assertDatabaseCount('chat_messages', 2);
    }
}
