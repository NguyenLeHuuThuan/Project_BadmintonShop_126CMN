<?php

namespace App\Http\Controllers\Api\Seller;

use App\Http\Controllers\Controller;
use App\Http\Requests\Seller\ReviewFilterRequest;
use App\Http\Requests\Seller\ReviewReplyRequest;
use App\Http\Resources\Seller\SellerReviewResource;
use App\Services\Seller\SellerReviewService;
use App\Traits\ApiResponse;
use DomainException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;

class SellerReviewController extends Controller
{
    use ApiResponse;

    public function __construct(
        private SellerReviewService $reviewService
    ) {}

    /**
     * GET /api/seller/reviews
     */
    public function index(
        ReviewFilterRequest $request
    ): JsonResponse {
        $reviews = $this->reviewService->getReviews(
            $request->validated()
        );

        return $this->success([
            'items' => SellerReviewResource::collection(
                $reviews->getCollection()
            )->resolve($request),

            'pagination' => [
                'current_page' => $reviews->currentPage(),
                'last_page' => $reviews->lastPage(),
                'per_page' => $reviews->perPage(),
                'total' => $reviews->total(),
            ],
        ], 'Lấy danh sách đánh giá thành công.');
    }

    /**
     * GET /api/seller/reviews/stats
     */
    public function statistics(): JsonResponse
    {
        $stats = $this->reviewService->getStatistics();

        return $this->success(
            $stats,
            'Lấy thống kê đánh giá thành công.'
        );
    }

    /**
     * POST /api/seller/reviews/{id}/reply
     */
    public function reply(
        ReviewReplyRequest $request,
        int $id
    ): JsonResponse {
        try {
            $review = $this->reviewService->reply(
                $id,
                $request->validated()['reply'],
                $request->user()->id
            );

            return $this->success(
                (new SellerReviewResource($review))->resolve($request),
                'Gửi phản hồi thành công.',
                201
            );

        } catch (ModelNotFoundException $e) {
            return $this->error(
                'Không tìm thấy đánh giá hợp lệ.',
                404
            );

        } catch (DomainException $e) {
            return $this->error(
                $e->getMessage(),
                409
            );
        }
    }

    /**
     * PATCH /api/seller/reviews/{id}/reply
     */
    public function updateReply(
        ReviewReplyRequest $request,
        int $id
    ): JsonResponse {
        try {
            $review = $this->reviewService->updateReply(
                $id,
                $request->validated()['reply'],
                $request->user()->id
            );

            return $this->success(
                (new SellerReviewResource($review))->resolve($request),
                'Cập nhật phản hồi thành công.'
            );

        } catch (ModelNotFoundException $e) {
            return $this->error(
                'Không tìm thấy đánh giá hợp lệ.',
                404
            );

        } catch (DomainException $e) {
            return $this->error(
                $e->getMessage(),
                409
            );
        }
    }
}