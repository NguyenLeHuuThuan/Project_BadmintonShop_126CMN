<?php

namespace App\Services\Seller;

use App\Models\Review;
use DomainException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class SellerReviewService
{
    /**
     * Lấy các đánh giá đã được duyệt.
     * Seller không thực hiện kiểm duyệt thay Admin.
     */
    private function baseQuery(): Builder
    {
        return Review::query()
            ->where('is_approved', true);
    }

    /**
     * Danh sách đánh giá.
     */
    public function getReviews(array $filters = []): LengthAwarePaginator
    {
        $query = $this->baseQuery()
            ->with([
                'user',
                'product',
            ]);

        // Tìm kiếm theo khách hàng, sản phẩm và nội dung
        if (!empty($filters['search'])) {
            $keyword = trim($filters['search']);

            $query->where(function ($q) use ($keyword) {

                $q->where('comment', 'like', "%{$keyword}%")

                    ->orWhereHas('user', function ($userQuery) use ($keyword) {
                        $userQuery->where(
                            'name',
                            'like',
                            "%{$keyword}%"
                        );
                    })

                    ->orWhereHas('product', function ($productQuery) use ($keyword) {
                        $productQuery->where(
                            'name',
                            'like',
                            "%{$keyword}%"
                        );
                    });
            });
        }

        // Lọc số sao
        if (isset($filters['rating'])) {
            $query->where('rating', $filters['rating']);
        }

        // Lọc trạng thái phản hồi
        $status = $filters['status'] ?? 'all';

        if ($status === 'replied') {
            $query->whereNotNull('seller_reply');
        }

        if ($status === 'unanswered') {
            $query->whereNull('seller_reply');
        }

        // Sắp xếp đánh giá
        $sort = $filters['sort'] ?? 'newest';

        switch ($sort) {

            case 'oldest':
                $query->orderBy('created_at', 'asc')
                    ->orderBy('id', 'asc');
                break;

            case 'highest':
                $query->orderBy('rating', 'desc')
                    ->orderBy('created_at', 'desc')
                    ->orderBy('id', 'desc');
                break;

            case 'lowest':
                $query->orderBy('rating', 'asc')
                    ->orderBy('created_at', 'desc')
                    ->orderBy('id', 'desc');
                break;

            default:
                $query->orderBy('created_at', 'desc')
                    ->orderBy('id', 'desc');
                break;
        }

        $perPage = $filters['per_page'] ?? 10;

        return $query->paginate($perPage);
    }

    /**
     * Thống kê tổng quan đánh giá.
     */
    public function getStatistics(): array
    {
        $stats = $this->baseQuery()
            ->selectRaw('COUNT(*) AS total')
            ->selectRaw('AVG(rating) AS average')
            ->selectRaw(
                'COUNT(seller_reply) AS replied'
            )
            ->first();

        $total = (int) ($stats->total ?? 0);
        $replied = (int) ($stats->replied ?? 0);

        return [
            'total' => $total,

            'average' => round(
                (float) ($stats->average ?? 0),
                1
            ),

            'replied' => $replied,

            'unanswered' => $total - $replied,
        ];
    }

    /**
     * Gửi phản hồi lần đầu.
     */
    public function reply(
        int $reviewId,
        string $reply,
        int $sellerId
    ): Review {
        return $this->saveReply(
            $reviewId,
            $reply,
            $sellerId,
            false
        );
    }

    /**
     * Chỉnh sửa phản hồi đã tồn tại.
     */
    public function updateReply(
        int $reviewId,
        string $reply,
        int $sellerId
    ): Review {
        return $this->saveReply(
            $reviewId,
            $reply,
            $sellerId,
            true
        );
    }

    /**
     * Xử lý lưu phản hồi.
     */
    private function saveReply(
        int $reviewId,
        string $reply,
        int $sellerId,
        bool $isUpdate
    ): Review {
        return DB::transaction(function () use (
            $reviewId,
            $reply,
            $sellerId,
            $isUpdate
        ) {
            $review = $this->baseQuery()
                ->lockForUpdate()
                ->findOrFail($reviewId);

            $hasReply = $review->seller_reply !== null;

            if (!$isUpdate && $hasReply) {
                throw new DomainException(
                    'Đánh giá này đã được phản hồi.'
                );
            }

            if ($isUpdate && !$hasReply) {
                throw new DomainException(
                    'Đánh giá này chưa có phản hồi để chỉnh sửa.'
                );
            }

            $review->seller_reply = $reply;
            $review->replied_by = $sellerId;
            $review->replied_at = now();

            $review->save();

            return $review->load([
                'user',
                'product',
            ]);
        });
    }
}