import { useState } from "react";
import { Star } from "lucide-react";

export default function SellerReviewsSection({ reviews = [], onSubmitReply }) {
  const [draftReplies, setDraftReplies] = useState({});
  const [errors, setErrors] = useState({});

  const handleSubmit = (e, reviewId) => {
    e.preventDefault();
    const text = (draftReplies[reviewId] || "").trim();
    if (!text) {
      setErrors((prev) => ({
        ...prev,
        [reviewId]: "Vui lòng nhập nội dung phản hồi.",
      }));
      return;
    }

    onSubmitReply(reviewId, text);
    setDraftReplies((prev) => {
      const next = { ...prev };
      delete next[reviewId];
      return next;
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next[reviewId];
      return next;
    });
  };

  return (
    <section className="flex flex-col gap-4">
      <h1 className="font-seller-headline text-[22px] font-bold text-seller-secondary">
        Đánh giá khách hàng & Phản hồi
      </h1>

      <div className="flex flex-col gap-4">
        {reviews.map((review) => (
          <div
            key={review.id}
            className="rounded-lg bg-seller-surface border border-seller-outline-variant p-5 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-seller-headline font-semibold text-sm text-seller-secondary">
                  {review.customer}
                </span>
                <span className="text-seller-outline">•</span>
                <span className="font-seller-headline font-semibold text-xs text-seller-primary">
                  {review.product}
                </span>
                <div
                  className="flex items-center gap-0.5 ml-1"
                  aria-label={`${review.stars} sao`}
                >
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={`w-3.5 h-3.5 ${
                        idx < review.stars
                          ? "fill-amber-400 text-amber-400"
                          : "text-seller-outline"
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>
              <span className="font-seller-body text-xs text-seller-on-surface-variant tabular-nums">
                {review.date}
              </span>
            </div>

            <p className="font-seller-body text-sm text-seller-on-surface">
              {review.text}
            </p>

            {review.reply ? (
              <div className="p-3 rounded bg-seller-primary-container/50 border border-seller-primary/20 font-seller-body text-xs text-seller-on-primary-container">
                <strong className="font-seller-headline font-semibold">
                  Phản hồi của SportPro Store:
                </strong>{" "}
                {review.reply}
              </div>
            ) : (
              <form
                onSubmit={(e) => handleSubmit(e, review.id)}
                className="flex flex-col gap-1 pt-1"
              >
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={draftReplies[review.id] || ""}
                    onChange={(e) => {
                      setDraftReplies((prev) => ({
                        ...prev,
                        [review.id]: e.target.value,
                      }));
                      if (errors[review.id]) {
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next[review.id];
                          return next;
                        });
                      }
                    }}
                    placeholder="Nhập phản hồi tới khách hàng..."
                    className="flex-1 min-w-[220px] rounded border border-seller-outline-variant bg-seller-surface px-3 py-1.5 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded bg-seller-primary hover:bg-seller-primary-hover text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
                  >
                    Gửi phản hồi
                  </button>
                </div>
                {errors[review.id] && (
                  <span className="text-xs text-seller-error">
                    {errors[review.id]}
                  </span>
                )}
              </form>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
