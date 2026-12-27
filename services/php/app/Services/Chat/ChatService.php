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
    public function __construct(
        private readonly ChatProductCatalogService $catalogService,
    ) {}

    public function checkHealth(): array
    {
        $baseUrl = $this->fastApiBaseUrl();

        try {
            $response = Http::acceptJson()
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
                'detail' => 'Không kết nối được dịch vụ AI_RAG. Vui lòng khởi chạy AI_RAG\\start_ai.bat.',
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
     * @param  array{message: string, session_token?: ?string, mode?: ?string}  $validated
     * @return array{session: ChatSession, user_message: ChatMessage, assistant_message: ChatMessage}
     */
    public function sendMessage(User $user, array $validated): array
    {
        $message = $validated['message'];
        $sessionToken = $validated['session_token'] ?? null;
        $mode = $validated['mode'] ?? 'auto';

        $existingSession = null;
        $history = [];

        if (! empty($sessionToken)) {
            $existingSession = $this->getSessionForUser($user, $sessionToken);
            $history = $existingSession->messages()
                ->whereIn('sender', ['user', 'assistant'])
                ->orderByDesc('id')
                ->limit(6)
                ->get(['sender', 'message'])
                ->reverse()
                ->values()
                ->map(fn (ChatMessage $m) => [
                    'role' => $m->sender,
                    'content' => $m->message,
                ])
                ->all();
        }

        $catalog = $this->catalogService->findRelevantProducts($message);

        $payload = [
            'message' => $message,
            'history' => $history,
            'mode' => $mode,
        ];
        if (! empty($catalog['product_context'])) {
            $payload['product_context'] = $catalog['product_context'];
        }

        $baseUrl = $this->fastApiBaseUrl();
        $timeout = max(5, (int) config('services.fastapi.timeout', 60));

        try {
            $response = Http::acceptJson()
                ->timeout($timeout)
                ->post("{$baseUrl}/api/chat", $payload);
        } catch (ConnectionException) {
            throw new ChatServiceUnavailableException(
                'Trợ lý AI hiện chưa sẵn sàng. Vui lòng kiểm tra AI_RAG (cổng 8001) và Ollama đang chạy.'
            );
        }

        if (! $response->successful()) {
            $detail = $response->json('detail');
            $friendlyMessage = is_string($detail) && $detail !== ''
                ? $detail
                : 'Dịch vụ AI tạm thời không thể phản hồi. Vui lòng thử lại sau.';

            throw new ChatServiceUnavailableException($friendlyMessage);
        }

        $aiData = $response->json();
        $answer = is_array($aiData) ? ($aiData['answer'] ?? null) : null;

        if (! is_string($answer) || trim($answer) === '') {
            throw new ChatServiceUnavailableException(
                'Phản hồi từ dịch vụ AI không hợp lệ. Vui lòng thử lại sau.'
            );
        }

        $metadata = [
            'route' => $aiData['route'] ?? null,
            'model_used' => $aiData['model_used'] ?? null,
            'reason' => $aiData['reason'] ?? null,
            'best_rag_score' => $aiData['best_rag_score'] ?? null,
            'sources' => is_array($aiData['sources'] ?? null) ? $aiData['sources'] : [],
            'latency_s' => $aiData['latency_s'] ?? null,
            'recommended_products' => $catalog['products'],
        ];

        return DB::transaction(function () use ($user, $existingSession, $message, $answer, $metadata) {
            $session = $existingSession ?? ChatSession::create([
                'user_id' => $user->id,
                'session_token' => (string) Str::uuid(),
                'title' => Str::limit($message, 60),
            ]);

            $userMessage = $session->messages()->create([
                'sender' => 'user',
                'message' => $message,
                'metadata' => null,
            ]);

            $assistantMessage = $session->messages()->create([
                'sender' => 'assistant',
                'message' => trim($answer),
                'metadata' => $metadata,
            ]);

            $session->touch();

            return [
                'session' => $session->fresh()->loadCount('messages'),
                'user_message' => $userMessage,
                'assistant_message' => $assistantMessage,
            ];
        });
    }

    private function fastApiBaseUrl(): string
    {
        return rtrim((string) config('services.fastapi.url', 'http://fastapi:8000'), '/');
    }
}
