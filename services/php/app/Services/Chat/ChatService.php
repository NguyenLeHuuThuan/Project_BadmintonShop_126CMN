<?php

namespace App\Services\Chat;

use App\Exceptions\ChatServiceUnavailableException;
use App\Models\ChatMessage;
use App\Models\ChatSession;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class ChatService
{
    private const HISTORY_LIMIT = 6;
    private const MAX_HISTORY_MESSAGE_CHARS = 800;
    private const MAX_MESSAGE_CHARS = 2000;

    public function __construct(
        private readonly ChatProductCatalogService $catalogService,
    ) {}

    public function buildChatUid(User $user): string
    {
        $salt = trim((string) config('services.chatbot.id_salt', ''));
        if ($salt === '') {
            $salt = 'chatbot-uid:'.(string) config('app.key', '');
        }

        return 'usr_'.substr(hash_hmac('sha256', (string) $user->id, $salt), 0, 24);
    }

    public function checkHealth(?User $user = null): array
    {
        $baseUrl = $this->fastApiBaseUrl();

        try {
            $response = Http::acceptJson()
                ->withHeaders($this->fastApiHeaders($user))
                ->timeout(5)
                ->get("{$baseUrl}/health");

            if (! $response->successful()) {
                return [
                    'status' => 'offline',
                    'ai_url' => $baseUrl,
                    'detail' => "Dịch vụ AI phản hồi mã lỗi HTTP {$response->status()}.",
                ];
            }

            $data = $response->json();

            return [
                'status' => 'online',
                'ai_url' => $baseUrl,
                'local_model' => $data['local_model'] ?? null,
                'local_fallback_model' => $data['local_fallback_model'] ?? null,
                'embed_model' => $data['embed_model'] ?? null,
                'cloud_model' => $data['cloud_model'] ?? null,
                'indexed_chunks' => $data['indexed_chunks'] ?? 0,
            ];
        } catch (ConnectionException) {
            return [
                'status' => 'offline',
                'ai_url' => $baseUrl,
                'detail' => 'Không kết nối được dịch vụ AI (services/fastapi). Vui lòng kiểm tra container bằng lệnh: docker compose up -d fastapi.',
            ];
        }
    }

    public function listSessions(User $user, int $limit = 20): Collection
    {
        return ChatSession::query()
            ->where('user_id', $user->id)
            ->withCount('messages')
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->limit($limit)
            ->get();
    }

    public function getSessionForUser(User $user, string $sessionToken): ChatSession
    {
        return ChatSession::query()
            ->where('session_token', $sessionToken)
            ->where('user_id', $user->id)
            ->firstOrFail();
    }

    /**
     * @return array{session: ChatSession, messages: Collection}
     */
    public function getSessionMessages(User $user, string $sessionToken): array
    {
        $session = $this->getSessionForUser($user, $sessionToken);
        $messages = $session->messages()
            ->orderBy('id')
            ->get();

        return [
            'session' => $session->loadCount('messages'),
            'messages' => $messages,
        ];
    }

    public function deleteSession(User $user, string $sessionToken): void
    {
        $session = $this->getSessionForUser($user, $sessionToken);
        $session->delete();
    }

    /**
     * @param  array{message?: ?string, session_token?: ?string, mode?: ?string, image_base64?: ?string, image_mime_type?: ?string}  $validated
     * @return array{session: ChatSession, user_message: ChatMessage, assistant_message: ChatMessage}
     */
    public function sendMessage(User $user, array $validated): array
    {
        $message = Str::substr(trim((string) ($validated['message'] ?? '')), 0, self::MAX_MESSAGE_CHARS);
        $sessionToken = $validated['session_token'] ?? null;
        $mode = $validated['mode'] ?? 'auto';
        $imageInfo = $this->normalizeImagePayload(
            $validated['image_base64'] ?? null,
            $validated['image_mime_type'] ?? null
        );
        $hasImage = $imageInfo !== null;

        $existingSession = null;
        $history = [];

        if (! empty($sessionToken)) {
            $existingSession = $this->getSessionForUser($user, $sessionToken);
            $history = $existingSession->messages()
                ->whereIn('sender', ['user', 'assistant'])
                ->orderByDesc('id')
                ->limit(self::HISTORY_LIMIT)
                ->get(['sender', 'message'])
                ->reverse()
                ->values()
                ->map(fn (ChatMessage $m) => [
                    'role' => $m->sender,
                    'content' => Str::substr((string) $m->message, 0, self::MAX_HISTORY_MESSAGE_CHARS),
                ])
                ->all();
        }

        $catalog = $message !== ''
            ? $this->catalogService->findRelevantProducts($message)
            : [
                'products' => [],
                'product_context' => null,
                'requested_limit' => null,
                'matched_categories' => [],
            ];

        $requestedLimit = $catalog['requested_limit'] ?? null;
        $matchedCategories = $catalog['matched_categories'] ?? [];
        $visionSnapshot = ['products' => [], 'product_context' => null];

        $productContextForAi = $catalog['product_context'];
        if ($hasImage && empty($productContextForAi)) {
            $visionSnapshot = $this->catalogService->getCatalogSnapshotForVision();
            $productContextForAi = $visionSnapshot['product_context'];
        }

        $payload = [
            'message' => $message,
            'history' => $history,
            'mode' => $mode,
        ];
        if (! empty($productContextForAi)) {
            $payload['product_context'] = $productContextForAi;
        }
        if ($hasImage) {
            $payload['image_base64'] = $imageInfo['data_url'];
            $payload['image_mime_type'] = $imageInfo['mime'];
        }

        $baseUrl = $this->fastApiBaseUrl();
        $timeout = max(5, (int) config('services.fastapi.timeout', 150));

        try {
            $response = Http::acceptJson()
                ->withHeaders($this->fastApiHeaders($user))
                ->timeout($timeout)
                ->post("{$baseUrl}/api/chat", $payload);
        } catch (ConnectionException $e) {
            $errorMessage = strtolower($e->getMessage());
            $isTimeout = str_contains($errorMessage, 'curl error 28')
                || str_contains($errorMessage, 'timed out')
                || str_contains($errorMessage, 'timeout');

            if ($isTimeout) {
                throw new ChatServiceUnavailableException(
                    'Trợ lý đang xử lý hơi lâu ở chế độ nội bộ, bạn vui lòng bấm Thử lại hoặc chuyển sang chế độ Tự động / Chuyên sâu để nhận phản hồi nhanh hơn nhé.'
                );
            }

            throw new ChatServiceUnavailableException(
                'Trợ lý tạm thời bị gián đoạn kết nối, bạn vui lòng bấm Thử lại sau vài giây nhé.'
            );
        }

        if (! $response->successful()) {
            if (in_array($response->status(), [401, 403], true)) {
                throw new ChatServiceUnavailableException(
                    'Dịch vụ AI tạm từ chối kết nối nội bộ. Vui lòng kiểm tra cấu hình CHATBOT_INTERNAL_SECRET.'
                );
            }

            $reply = $response->json('reply');
            $detail = $response->json('detail');
            $friendlyMessage = is_string($reply) && trim($reply) !== ''
                ? trim($reply)
                : (is_string($detail) && trim($detail) !== ''
                    ? trim($detail)
                    : 'Dịch vụ AI tạm thời không thể phản hồi. Vui lòng thử lại sau.');

            throw new ChatServiceUnavailableException($friendlyMessage);
        }

        $aiData = $response->json();
        if (is_array($aiData) && array_key_exists('ok', $aiData) && $aiData['ok'] === false) {
            $errorReply = $aiData['reply'] ?? null;
            $friendlyMessage = is_string($errorReply) && trim($errorReply) !== ''
                ? trim($errorReply)
                : 'Dịch vụ AI tạm thời không thể phản hồi. Vui lòng thử lại sau.';

            throw new ChatServiceUnavailableException($friendlyMessage);
        }

        $answer = null;
        if (is_array($aiData)) {
            $candidate = $aiData['reply'] ?? null;
            if (! is_string($candidate) || trim($candidate) === '') {
                $candidate = $aiData['answer'] ?? null;
            }
            $answer = $candidate;
        }

        if (! is_string($answer) || trim($answer) === '') {
            throw new ChatServiceUnavailableException(
                'Phản hồi từ dịch vụ AI không hợp lệ. Vui lòng thử lại sau.'
            );
        }

        $visionAnalysis = is_array($aiData['vision_analysis'] ?? null)
            ? $aiData['vision_analysis']
            : null;

        $candidatePool = $catalog['products'];
        if ($hasImage && $visionAnalysis !== null && $visionAnalysis !== []) {
            $visionCatalog = $this->catalogService->findProductsForVision($message, $visionAnalysis);
            $mergedById = [];
            foreach (array_merge($visionCatalog['products'], $visionSnapshot['products']) as $item) {
                if (is_array($item) && isset($item['id'])) {
                    $mergedById[$item['id']] = $item;
                }
            }
            $candidatePool = array_values($mergedById);
            if ($matchedCategories === [] && ! empty($visionCatalog['matched_categories'])) {
                $matchedCategories = $visionCatalog['matched_categories'];
            }
        }

        // Chỉ giữ lại đúng các sản phẩm AI thực sự nhắc tên trong câu trả lời và đúng giới hạn số lượng
        $recommendedProducts = $this->catalogService->filterProductsMentionedInAnswer(
            $answer,
            $candidatePool,
            $requestedLimit,
            $matchedCategories
        );

        $assistantMetadata = [
            'route' => $aiData['route'] ?? null,
            'model_used' => $aiData['model_used'] ?? null,
            'reason' => $aiData['reason'] ?? null,
            'best_rag_score' => $aiData['best_rag_score'] ?? null,
            'sources' => is_array($aiData['sources'] ?? null) ? $aiData['sources'] : [],
            'latency_s' => $aiData['latency_s'] ?? null,
            'vision_analysis' => $visionAnalysis,
            'recommended_products' => $recommendedProducts,
        ];

        $userMetadata = null;
        if ($hasImage) {
            $userMetadata = [
                'has_image' => true,
                'is_image_only' => $message === '',
                'image_mime_type' => $imageInfo['mime'],
                'image_data_url' => strlen($imageInfo['data_url']) <= 300000
                    ? $imageInfo['data_url']
                    : null,
            ];
        }

        $storedUserMessage = $message !== '' ? $message : 'Đã gửi hình ảnh sản phẩm';
        $defaultTitle = $message !== ''
            ? Str::limit($message, 60)
            : 'Tìm kiếm sản phẩm bằng hình ảnh';

        return DB::transaction(function () use (
            $user,
            $existingSession,
            $defaultTitle,
            $storedUserMessage,
            $userMetadata,
            $answer,
            $assistantMetadata
        ) {
            $session = $existingSession ?? ChatSession::create([
                'user_id' => $user->id,
                'session_token' => (string) Str::uuid(),
                'title' => $defaultTitle,
            ]);

            $userMessage = $session->messages()->create([
                'sender' => 'user',
                'message' => $storedUserMessage,
                'metadata' => $userMetadata,
            ]);

            $assistantMessage = $session->messages()->create([
                'sender' => 'assistant',
                'message' => trim($answer),
                'metadata' => $assistantMetadata,
            ]);

            $session->touch();

            return [
                'session' => $session->fresh()->loadCount('messages'),
                'user_message' => $userMessage,
                'assistant_message' => $assistantMessage,
            ];
        });
    }

    /**
     * @return array{data_url: string, mime: string}|null
     */
    private function normalizeImagePayload(?string $rawImage, ?string $rawMime): ?array
    {
        $trimmed = trim((string) ($rawImage ?? ''));
        if ($trimmed === '') {
            return null;
        }

        if (str_starts_with(strtolower($trimmed), 'data:')) {
            if (preg_match('/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+\/=\s]+)$/i', $trimmed, $matches)) {
                $mime = strtolower($matches[1]);
                $body = preg_replace('/\s+/', '', $matches[2]) ?? '';

                return ['data_url' => "data:{$mime};base64,{$body}", 'mime' => $mime];
            }

            return null;
        }

        $mime = strtolower(trim((string) ($rawMime ?? '')));
        if (! in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            return null;
        }

        $body = preg_replace('/\s+/', '', $trimmed) ?? '';

        return ['data_url' => "data:{$mime};base64,{$body}", 'mime' => $mime];
    }

    /**
     * @return array<string, string>
     */
    private function fastApiHeaders(?User $user = null): array
    {
        $headers = [];
        $secret = trim((string) config('services.chatbot.internal_secret', ''));
        if ($secret !== '') {
            $headers['X-Internal-Secret'] = $secret;
        }
        if ($user !== null) {
            $headers['X-Chat-Uid'] = $this->buildChatUid($user);
        }

        return $headers;
    }

    private function fastApiBaseUrl(): string
    {
        return rtrim((string) config('services.fastapi.url', 'http://fastapi:8000'), '/');
    }
}
