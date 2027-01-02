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
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;

class ChatController extends Controller
{
    use ApiResponse;

    private const MAX_MESSAGES_PER_MINUTE = 15;

    public function __construct(
        private readonly ChatService $chatService,
    ) {}

    public function health(Request $request): JsonResponse
    {
        if ($denied = $this->ensureEligibleUser($request)) {
            return $denied;
        }

        $status = $this->chatService->checkHealth($request->user());

        return $this->success($status, 'Kiểm tra trạng thái dịch vụ AI thành công')
            ->header('Cache-Control', 'no-store');
    }

    public function sessions(Request $request): JsonResponse
    {
        if ($denied = $this->ensureEligibleUser($request)) {
            return $denied;
        }

        $sessions = $this->chatService->listSessions($request->user());

        return $this->success(
            ChatSessionResource::collection($sessions)->resolve(),
            'Lấy danh sách phiên trò chuyện thành công'
        )->header('Cache-Control', 'no-store');
    }

    public function messages(Request $request, string $sessionToken): JsonResponse
    {
        if ($denied = $this->ensureEligibleUser($request)) {
            return $denied;
        }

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
        if ($denied = $this->ensureEligibleUser($request)) {
            return $denied;
        }

        $user = $request->user();
        $validated = $request->validated();

        $rateKey = 'chat:send:'.$user->id;
        if (RateLimiter::tooManyAttempts($rateKey, self::MAX_MESSAGES_PER_MINUTE)) {
            $retryAfter = max(1, RateLimiter::availableIn($rateKey));

            return $this->error(
                "Bạn gửi tin nhắn quá nhanh. Vui lòng thử lại sau {$retryAfter} giây.",
                429
            )->header('Retry-After', (string) $retryAfter);
        }

        $hasImage = ! empty($validated['image_base64']);
        $visionLimit = max(1, (int) config('services.chatbot.vision_daily_limit', 15));
        $visionKey = 'chat:vision:daily:'.$user->id.':'.now()->format('Y-m-d');
        if ($hasImage && RateLimiter::tooManyAttempts($visionKey, $visionLimit)) {
            $retryAfter = max(60, RateLimiter::availableIn($visionKey) ?: (int) now()->secondsUntilEndOfDay());

            return $this->error(
                "Bạn đã sử dụng hết {$visionLimit} lượt phân tích hình ảnh hôm nay. Vui lòng thử lại vào ngày mai hoặc nhắn bằng văn bản.",
                429
            )->header('Retry-After', (string) $retryAfter);
        }

        $lockTtl = max(30, (int) config('services.chatbot.lock_ttl', 165));
        $lock = Cache::lock('chat:inflight:'.$user->id, $lockTtl);
        if (! $lock->get()) {
            return $this->error(
                'Trợ lý đang xử lý câu hỏi trước của bạn. Vui lòng đợi phản hồi xong rồi gửi tiếp.',
                429
            )->header('Retry-After', '3');
        }

        try {
            RateLimiter::hit($rateKey, 60);
            if ($hasImage) {
                $secondsUntilReset = max(60, (int) now()->secondsUntilEndOfDay());
                RateLimiter::hit($visionKey, $secondsUntilReset);
            }

            $result = $this->chatService->sendMessage($user, $validated);
        } catch (ModelNotFoundException) {
            return $this->error('Không tìm thấy phiên trò chuyện.', 404);
        } catch (ChatServiceUnavailableException $e) {
            return $this->error($e->getMessage(), 503);
        } finally {
            $lock->release();
        }

        return $this->success([
            'session' => (new ChatSessionResource($result['session']))->resolve(),
            'user_message' => (new ChatMessageResource($result['user_message']))->resolve(),
            'assistant_message' => (new ChatMessageResource($result['assistant_message']))->resolve(),
        ], 'Gửi tin nhắn thành công');
    }

    public function destroySession(Request $request, string $sessionToken): JsonResponse
    {
        if ($denied = $this->ensureEligibleUser($request)) {
            return $denied;
        }

        try {
            $this->chatService->deleteSession($request->user(), $sessionToken);
        } catch (ModelNotFoundException) {
            return $this->error('Không tìm thấy phiên trò chuyện.', 404);
        }

        return $this->success(null, 'Đã xóa phiên trò chuyện thành công');
    }

    private function ensureEligibleUser(Request $request): ?JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return $this->error('Chưa xác thực người dùng.', 401);
        }

        if ($user->status !== 'active' || $user->email_verified_at === null) {
            return $this->error('Tài khoản chưa được xác minh email hoặc đang bị khóa, không thể sử dụng trợ lý AI.', 403);
        }

        return null;
    }
}
