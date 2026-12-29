<?php

namespace App\Http\Controllers\Api\Chat;

use App\Exceptions\ChatServiceUnavailableException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Chat\SendChatMessageRequest;
use App\Http\Resources\Chat\ChatMessageResource;
use App\Http\Resources\Chat\ChatSessionResource;
use App\Services\Chat\ChatService;
use App\Traits\ApiResponse;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

class ChatController extends Controller
{
    use ApiResponse;

    private const MAX_MESSAGES_PER_MINUTE = 15;

    public function __construct(
        private readonly ChatService $chatService,
    ) {}

    public function health(): JsonResponse
    {
        $status = $this->chatService->checkHealth();

        return $this->success($status, 'Kiểm tra trạng thái dịch vụ AI thành công')
            ->header('Cache-Control', 'no-store');
    }

    public function sessions(Request $request): JsonResponse
    {
        $sessions = $this->chatService->listSessions($request->user());

        return $this->success(
            ChatSessionResource::collection($sessions)->resolve(),
            'Lấy danh sách phiên trò chuyện thành công'
        )->header('Cache-Control', 'no-store');
    }

    public function messages(Request $request, string $sessionToken): JsonResponse
    {
        try {
            $result = $this->chatService->getSessionMessages($request->user(), $sessionToken);
        } catch (ModelNotFoundException) {
            return $this->error('Không tìm thấy phiên trò chuyện.', 404);
        }

        return $this->success([
            'session' => (new ChatSessionResource($result['session']))->resolve(),
            'messages' => ChatMessageResource::collection($result['messages'])->resolve(),
        ], 'Lấy lịch sử trò chuyện thành công')->header('Cache-Control', 'no-store');
    }

    public function sendMessage(SendChatMessageRequest $request): JsonResponse
    {
        $user = $request->user();

        if ($user->status !== 'active') {
            return $this->error('Tài khoản hiện không thể sử dụng trợ lý AI.', 403);
        }

        $rateKey = 'chat:send:'.$user->id;
        if (RateLimiter::tooManyAttempts($rateKey, self::MAX_MESSAGES_PER_MINUTE)) {
            $retryAfter = max(1, RateLimiter::availableIn($rateKey));

            return $this->error(
                "Bạn gửi tin nhắn quá nhanh. Vui lòng thử lại sau {$retryAfter} giây.",
                429
            )->header('Retry-After', (string) $retryAfter);
        }

        RateLimiter::hit($rateKey, 60);

        try {
            $result = $this->chatService->sendMessage($user, $request->validated());
        } catch (ModelNotFoundException) {
            return $this->error('Không tìm thấy phiên trò chuyện.', 404);
        } catch (ChatServiceUnavailableException $e) {
            return $this->error($e->getMessage(), 503);
        }

        return $this->success([
            'session' => (new ChatSessionResource($result['session']))->resolve(),
            'user_message' => (new ChatMessageResource($result['user_message']))->resolve(),
            'assistant_message' => (new ChatMessageResource($result['assistant_message']))->resolve(),
        ], 'Gửi tin nhắn thành công');
    }

    public function destroySession(Request $request, string $sessionToken): JsonResponse
    {
        try {
            $this->chatService->deleteSession($request->user(), $sessionToken);
        } catch (ModelNotFoundException) {
            return $this->error('Không tìm thấy phiên trò chuyện.', 404);
        }

        return $this->success(null, 'Đã xóa phiên trò chuyện thành công');
    }
}
