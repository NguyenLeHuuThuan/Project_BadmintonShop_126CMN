
  import { useEffect, useState } from "react";
  import { Star, Search, MessageSquare } from "lucide-react";
  import sellerReviewApi from "../../../api/Seller/sellerReviewApi";

  // KAN-46: Quản lý đánh giá Seller

  function Stars({ value }) {
    return (
      <div className="flex items-center gap-0.5" aria-label={`${value} sao`}>
        {Array.from({ length: 5 }).map((_, index) => (
          <Star
            key={index}
            aria-hidden="true"
            className={`h-4 w-4 ${
              index < value
                ? "fill-amber-400 text-amber-400"
                : "text-seller-outline"
            }`}
          />
        ))}
      </div>
    );
  }

  export default function SellerReviewsSection({ onNotify }) {
    // Dữ liệu thật từ Backend
    const [reviews, setReviews] = useState([]);

    const [stats, setStats] = useState({
      total: "—",
      average: "—",
      replied: "—",
      unanswered: "—",
    });

    // Bộ lọc đánh giá
    const [keyword, setKeyword] = useState("");
    const [rating, setRating] = useState("all");
    const [status, setStatus] = useState("all");
    const [sortBy, setSortBy] = useState("newest");

    // Phân trang
    const [page, setPage] = useState(1);

    const [pagination, setPagination] = useState({
      current_page: 1,
      last_page: 1,
      per_page: 10,
      total: 0,
    });

    // Trạng thái gọi API
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState("");
    const [revision, setRevision] = useState(0);

    // Quản lý phản hồi
    const [activeId, setActiveId] = useState(null);
    const [replyText, setReplyText] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    // Lấy danh sách và thống kê từ Backend
    useEffect(() => {
      const controller = new AbortController();

      const loadReviews = async () => {
        setLoading(true);
        setListError("");

        try {
          const params = {
            search: keyword.trim() || undefined,
            rating: rating === "all" ? undefined : Number(rating),
            status: status === "all" ? undefined : status,
            sort: sortBy,
            page,
            per_page: 10,
          };

          const [reviewResponse, statsResponse] = await Promise.all([
            sellerReviewApi.getReviews(params, controller.signal),
            sellerReviewApi.getStatistics(controller.signal),
          ]);

          if (controller.signal.aborted) return;

          const result = reviewResponse.data;
          const statistics = statsResponse.data;

          if (!Array.isArray(result.items)) {
            throw new Error("Dữ liệu danh sách đánh giá không hợp lệ.");
          }

          // Quay về trang hợp lệ nếu số lượng bản ghi giảm
          if (page > result.pagination.last_page) {
            setPage(result.pagination.last_page);
            return;
          }

          setReviews(result.items);
          setPagination(result.pagination);

          setStats({
            ...statistics,
            average: Number(statistics.average || 0).toFixed(1),
          });
        } catch (err) {
          if (controller.signal.aborted) return;

          setListError(
            err.response?.data?.message ||
            err.message ||
            "Không thể tải danh sách đánh giá."
          );
        } finally {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        }
      };

      // Hạn chế gọi API liên tục khi nhập từ khóa
      const timer = setTimeout(loadReviews, 250);

      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    }, [keyword, rating, status, sortBy, page, revision]);

    // API đã thực hiện tìm kiếm, lọc và sắp xếp
    const filtered = reviews;

    const openReply = (review) => {
      if (saving) return;

      setActiveId(review.id);
      setReplyText(review.reply || "");
      setError("");
    };

    const cancelReply = () => {
      setActiveId(null);
      setReplyText("");
      setError("");
    };

    const resetFilters = () => {
      setKeyword("");
      setRating("all");
      setStatus("all");
      setSortBy("newest");
      setPage(1);
      cancelReply();
    };

    // Gửi hoặc chỉnh sửa phản hồi qua Backend
    const handleSubmit = async (e, reviewId) => {
      e.preventDefault();

      if (saving) return;

      const text = replyText.trim();

      if (!text) {
        setError("Vui lòng nhập nội dung phản hồi.");
        return;
      }

      if (text.length > 500) {
        setError("Phản hồi không được vượt quá 500 ký tự.");
        return;
      }

      const review = reviews.find((item) => item.id === reviewId);

      if (!review) {
        setError("Không tìm thấy đánh giá.");
        return;
      }

      setSaving(true);
      setError("");

      try {
        const hasReply = Boolean(review.reply?.trim());

        const response = hasReply
          ? await sellerReviewApi.updateReply(reviewId, text)
          : await sellerReviewApi.createReply(reviewId, text);

        cancelReply();

        // Tải lại danh sách và thống kê
        setRevision((previous) => previous + 1);

        onNotify?.(
          response.message ||
          (hasReply
            ? "Đã cập nhật phản hồi."
            : "Đã gửi phản hồi.")
        );
      } catch (err) {
        setError(
          err.response?.data?.errors?.reply?.[0] ||
          err.response?.data?.message ||
          "Không thể lưu phản hồi. Vui lòng thử lại."
        );
      } finally {
        setSaving(false);
      }
    };

    const filterClass =
      "rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary";

    const primaryButton =
      "rounded bg-seller-primary px-4 py-2 font-seller-headline text-xs font-semibold text-white hover:bg-seller-primary-hover transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

    const statCards = [
      {
        label: "Tổng đánh giá",
        value: stats.total,
        color: "text-seller-secondary",
      },
      {
        label: "Điểm trung bình",
        value: stats.average,
        color: "text-seller-secondary",
        star: true,
      },
      {
        label: "Đã phản hồi",
        value: stats.replied,
        color: "text-seller-primary",
      },
      {
        label: "Chưa phản hồi",
        value: stats.unanswered,
        color: "text-amber-600",
      },
    ];

    return (
      <section className="flex min-w-0 flex-col gap-5">

        {/* Tiêu đề */}

        <div>
          <h1 className="font-seller-headline text-[22px] font-bold text-seller-secondary">
            Quản lý đánh giá
          </h1>

          <p className="mt-1 font-seller-body text-sm text-seller-on-surface-variant">
            Theo dõi và phản hồi đánh giá sản phẩm từ khách hàng.
          </p>
        </div>

        {/* Thống kê */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          {statCards.map((item) => (

            <div
              key={item.label}
              className="rounded-lg border border-seller-outline-variant bg-seller-surface p-5"
            >

              <p className="font-seller-body text-sm text-seller-on-surface-variant">
                {item.label}
              </p>

              <div className="mt-2 flex items-center gap-2">

                <p className={`font-seller-headline text-3xl font-bold ${item.color}`}>
                  {item.value}
                </p>

                {item.star && (
                  <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                )}

              </div>

            </div>

          ))}

        </div>

        {/* Bộ lọc */}

        <div className="rounded-lg border border-seller-outline-variant bg-seller-surface p-4">

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">

            <div className="relative">

              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-seller-outline" />

              <input
                type="search"
                aria-label="Tìm kiếm đánh giá"
                value={keyword}
                disabled={saving}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(1);
                  cancelReply();
                }}
                placeholder="Tìm khách hàng, sản phẩm..."
                className={`${filterClass} w-full pl-9`}
              />

            </div>

            <select
              aria-label="Lọc số sao"
              value={rating}
              disabled={saving}
            onChange={(e) => {
              setRating(e.target.value);
              setPage(1);
              cancelReply();
            }}
              className={filterClass}
            >

              <option value="all">Tất cả số sao</option>

              {[5, 4, 3, 2, 1].map((star) => (
                <option key={star} value={star}>
                  {star} sao
                </option>
              ))}

            </select>

            <select
              aria-label="Lọc trạng thái"
              value={status}
              disabled={saving}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
                cancelReply();
              }}
              className={filterClass}
            >

              <option value="all">Tất cả trạng thái</option>
              <option value="replied">Đã phản hồi</option>
              <option value="unanswered">Chưa phản hồi</option>

            </select>

            <select
              aria-label="Sắp xếp"
              value={sortBy}
              disabled={saving}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
                cancelReply();
              }}
              className={filterClass}
            >

              <option value="newest">Mới nhất</option>
              <option value="oldest">Cũ nhất</option>
              <option value="highest">Điểm cao nhất</option>
              <option value="lowest">Điểm thấp nhất</option>

            </select>

          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">

            <p className="font-seller-body text-xs text-seller-on-surface-variant">
              Hiển thị {filtered.length}/{pagination.total} đánh giá
            </p>

            <button
              type="button"
              onClick={resetFilters}
              disabled={saving}
              className="font-seller-headline text-xs font-semibold text-seller-primary hover:underline"
            >
              Đặt lại bộ lọc
            </button>

          </div>

        </div>

        {/* Danh sách đánh giá */}

        <div className="flex flex-col gap-4">

              {loading ? (
        <div
          role="status"
          className="rounded-lg border border-seller-outline-variant bg-seller-surface p-10 text-center text-sm"
        >
          Đang tải đánh giá...
        </div>
      ) : listError ? (
        <div className="rounded-lg border border-seller-outline-variant bg-seller-surface p-6 text-center">
          <p role="alert" className="text-sm text-seller-error">
            {listError}
          </p>

          <button
            type="button"
            onClick={() => setRevision((previous) => previous + 1)}
            className={`${primaryButton} mt-3`}
          >
            Thử lại
          </button>
        </div>
      ) : filtered.length === 0 ? (

            <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-seller-outline-variant bg-seller-surface p-10 text-center">

              <MessageSquare className="h-10 w-10 text-seller-outline" />

              <p className="font-seller-headline font-semibold text-seller-secondary">
                Không tìm thấy đánh giá
              </p>

              <p className="font-seller-body text-sm text-seller-on-surface-variant">
                Hãy thử thay đổi từ khóa hoặc bộ lọc.
              </p>

              <button
                type="button"
                onClick={resetFilters}
                disabled={saving}
                className={primaryButton}
              >
                Đặt lại bộ lọc
              </button>

            </div>

          ) : (

            filtered.map((review) => {

              const hasReply = Boolean(review.reply?.trim());

              return (

                <article
                  key={review.id}
                  className="flex flex-col gap-4 rounded-lg border border-seller-outline-variant bg-seller-surface p-5"
                >

                  {/* Thông tin khách hàng */}

                  <div className="flex flex-wrap items-start justify-between gap-3">

                    <div className="flex items-center gap-3">

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-seller-primary-container font-seller-headline font-bold text-seller-on-primary-container">

                        {review.customer?.charAt(0).toUpperCase()}

                      </div>

                      <div>

                        <div className="flex flex-wrap items-center gap-2">

                          <span className="font-seller-headline text-sm font-semibold text-seller-secondary">
                            {review.customer}
                          </span>

                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              hasReply
                                ? "bg-seller-primary-container text-seller-on-primary-container"
                                : "bg-seller-warning-container text-seller-on-warning-container"
                            }`}
                          >
                            {hasReply
                              ? "Đã phản hồi"
                              : "Chưa phản hồi"}
                          </span>

                        </div>

                        <span className="font-seller-body text-xs text-seller-on-surface-variant">
                          {review.date}
                        </span>

                      </div>

                    </div>

                    <Stars value={review.stars} />

                  </div>

                  {/* Sản phẩm */}

                  <div className="rounded bg-seller-surface-low p-3">

                    <p className="font-seller-body text-xs text-seller-on-surface-variant">
                      Sản phẩm được đánh giá
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-2">

                      <p className="font-seller-headline text-sm font-semibold text-seller-secondary">
                        {review.product}
                      </p>

                      {review.variant && (
                        <span className="rounded border border-seller-outline-variant bg-seller-surface px-2 py-0.5 text-xs">
                          {review.variant}
                        </span>
                      )}

                    </div>

                  </div>

                  {/* Nội dung */}

                  <p className="whitespace-pre-wrap break-words font-seller-body text-sm text-seller-on-surface">
                    {review.text}
                  </p>

                  {/* Phản hồi hiện tại */}

                  {hasReply && activeId !== review.id && (

                    <div className="rounded border border-seller-primary/20 bg-seller-primary-container/50 p-3">

                      <p className="font-seller-headline text-xs font-semibold text-seller-on-primary-container">
                        Phản hồi của shop
                      </p>

                      <p className="mt-2 whitespace-pre-wrap break-words font-seller-body text-sm text-seller-on-primary-container">
                        {review.reply}
                      </p>

                    </div>

                  )}

                  {/* Form phản hồi */}

                  {activeId === review.id ? (

                    <form
                      onSubmit={(e) => handleSubmit(e, review.id)}
                      className="flex flex-col gap-3 rounded border border-seller-outline-variant bg-seller-surface-low p-3"
                    >

                      <label
                        htmlFor={`reply-${review.id}`}
                        className="font-seller-headline text-sm font-semibold text-seller-secondary"
                      >
                        Phản hồi khách hàng
                      </label>

                      <textarea
                        id={`reply-${review.id}`}
                        rows={4}
                        maxLength={500}
                        value={replyText}
                        disabled={saving}
                        onChange={(e) => {
                          setReplyText(e.target.value);
                          setError("");
                        }}
                        placeholder="Nhập nội dung phản hồi..."
                        className={`${filterClass} w-full resize-y`}
                      />

                      {error && (
                        <p role="alert" className="text-xs text-seller-error">
                          {error}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3">

                        <span className="text-xs text-seller-on-surface-variant">
                          {replyText.length}/500 ký tự
                        </span>

                        <div className="flex gap-2">

                          <button
                            type="button"
                            onClick={cancelReply}
                            disabled={saving}
                            className="rounded border border-seller-outline-variant bg-seller-surface px-4 py-2 text-xs font-semibold"
                          >
                            Hủy
                          </button>

                          <button
                            type="submit"
                            disabled={saving || !replyText.trim()}
                            className={primaryButton}
                          >
                            {saving
                              ? "Đang lưu..."
                              : hasReply
                                ? "Lưu thay đổi"
                                : "Gửi phản hồi"}
                          </button>

                        </div>

                      </div>

                    </form>

                  ) : (

                    <div className="flex justify-end border-t border-seller-outline-variant pt-3">

                      <button
                        type="button"
                        onClick={() => openReply(review)}
                        disabled={saving}
                        className={primaryButton}
                      >
                        {hasReply ? "Sửa phản hồi" : "Trả lời"}
                      </button>

                    </div>

                  )}

                </article>

              );

            })

          )}

        </div>
        {!loading && !listError && pagination.last_page > 1 && (
          <div className="flex items-center justify-between rounded-lg border border-seller-outline-variant bg-seller-surface p-4">

            <span className="font-seller-body text-sm text-seller-on-surface-variant">
              Trang {pagination.current_page}/{pagination.last_page}
            </span>

            <div className="flex gap-2">

              <button
                type="button"
                disabled={saving || page <= 1}
                onClick={() => {
                  cancelReply();
                  setPage((previous) => previous - 1);
                }}
                className={primaryButton}
              >
                Trang trước
              </button>

              <button
                type="button"
                disabled={saving || page >= pagination.last_page}
                onClick={() => {
                  cancelReply();
                  setPage((previous) => previous + 1);
                }}
                className={primaryButton}
              >
                Trang sau
              </button>

            </div>
          </div>
        )}
      </section>
    );
  }
