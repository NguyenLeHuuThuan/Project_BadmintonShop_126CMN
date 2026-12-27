import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Star } from "lucide-react";
import { reviewApi } from "../../../api/Customer/accountApi";
import { AccountDialog, EmptyState, Field, FilterTabs, LoadState, Pagination, PanelHeading, primaryButton, ProductSummary, secondaryButton } from "../../../components/common/Customer/AccountUI";
import { useAccountAction, useAccountQuery } from "./useAccountData";

const stars = [1, 2, 3, 4, 5];
const formatDate = value => new Date(value.replace(" ", "T")).toLocaleDateString("vi-VN");

function ReviewForm({ item, editing, close, saved, notify }) {
    const [rating, setRating] = useState(editing ? item.rating : 0);
    const [comment, setComment] = useState(editing ? item.comment ?? "" : "");
    const [hover, setHover] = useState(0);
    const { busy, errors, failure, run } = useAccountAction(notify);
    return <AccountDialog title={editing ? "Chỉnh sửa đánh giá" : "Viết đánh giá"} onClose={close} busy={busy}>
        <ProductSummary item={item} />
        <form className="mt-4 space-y-4" onSubmit={event => {
            event.preventDefault();
            const fields = { rating, comment: comment.trim() };
            run(() => editing ? reviewApi.update(item.id, fields) : reviewApi.create(item, fields), saved);
        }}>
            <fieldset disabled={busy}>
                <legend className="mb-1 text-xs font-semibold">Mức độ hài lòng</legend>
                <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
                    {stars.map(value => <label key={value} onMouseEnter={() => setHover(value)} className="cursor-pointer rounded-lg p-1.5 has-[:focus-visible]:outline-2">
                        <input type="radio" name="rating" className="sr-only" value={value} checked={rating === value}
                            onChange={() => setRating(value)} aria-label={value + " sao"} required />
                        <Star aria-hidden="true" className={"size-6 " + (value <= (hover || rating) ? "fill-amber-400 text-amber-500" : "text-gray-400")} />
                    </label>)}
                </div>
                {errors.rating && <p className="text-xs text-red-700">{errors.rating}</p>}
            </fieldset>
            <Field label="Nhận xét" error={errors.comment}>{props =>
                <textarea {...props} rows={4} maxLength={2000} required disabled={busy} value={comment} onChange={event => setComment(event.target.value)} />
            }</Field>
            {failure && <p role="alert" className="text-sm text-red-700">{failure}</p>}
            <div className="flex flex-wrap justify-end gap-2">
                <button type="button" className={secondaryButton} onClick={close} disabled={busy}>Hủy</button>
                <button type="submit" className={primaryButton} disabled={busy || !rating || !comment.trim()}>
                    {busy ? "Đang gửi…" : editing ? "Lưu đánh giá" : "Gửi đánh giá"}
                </button>
            </div>
        </form>
    </AccountDialog>;
}

export default function ReviewsPanel({ notify }) {
    const [params, setParams] = useSearchParams();
    const tab = params.get("tab") === "written" ? "written" : "pending";
    const rawOrder = params.get("order");
    const order = tab === "pending" && /^[1-9]\d*$/.test(rawOrder ?? "") ? rawOrder : undefined;
    const page = Math.max(1, Number(params.get("page")) || 1);
    const { data, error, reload } = useAccountQuery(reviewApi.list, { tab, order, page });
    const { busy, failure, run } = useAccountAction(notify);
    const [modal, setModal] = useState(null);

    function saved() {
        setModal(null);
        if (data?.data.length === 1 && page > 1) {
            setParams(current => { current.set("page", String(page - 1)); return current; });
        } else {
            reload();
        }
    }

    return <>
        <PanelHeading title="Đánh giá sản phẩm" />
        <FilterTabs options={[["pending", "Chờ đánh giá"], ["written", "Đã đánh giá"]]} active={tab}
            onChange={next => setParams(next === "written" ? { tab: next } : {})} label="Trạng thái đánh giá" />
        {order && <button type="button" className="my-2 block text-sm font-semibold text-red-700 hover:underline" onClick={() => setParams({})}>Xem sản phẩm từ tất cả đơn</button>}
        {!data ? <LoadState error={error} retry={reload} /> : !data.data.length
            ? <EmptyState icon={Star} title={tab === "pending" ? "Không có sản phẩm chờ đánh giá" : "Bạn chưa viết đánh giá nào"}>
                {tab === "pending" ? "Sản phẩm sẽ xuất hiện tại đây sau khi đơn hàng hoàn thành." : "Bạn có thể viết đánh giá cho sản phẩm đã nhận."}
            </EmptyState>
            : <div className="mt-3 space-y-3">{data.data.map(item => <article key={item.id} className="rounded-xl border border-gray-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <ProductSummary item={item} meta={[item.order?.order_code, item.order?.delivered_at && "Nhận ngày " + formatDate(item.order.delivered_at)].filter(Boolean).join(" · ")}>
                        {item.product && <Link to={"/products/" + item.product.id} className="text-sm font-semibold hover:text-red-700">{item.product_name ?? item.product.name}</Link>}
                    </ProductSummary>
                    {tab === "pending" && <button type="button" className={primaryButton} onClick={() => setModal({ item })}>Viết đánh giá</button>}
                </div>
                {tab === "written" && <>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-600">
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-800"><Star aria-hidden="true" className="size-4 fill-amber-400" />{item.rating}/5</span>
                        <time dateTime={item.created_at}>{formatDate(item.created_at)}</time>
                        <span className={"rounded-full px-2 py-1 font-semibold " + (item.is_approved ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800")}>
                            {item.is_approved ? "Đang hiển thị" : "Chờ duyệt"}
                        </span>
                    </div>
                    <p className="my-3 whitespace-pre-wrap break-words text-sm">{item.comment}</p>
                    <div className="flex flex-wrap gap-2">
                        <button type="button" className={secondaryButton} onClick={() => setModal({ item, editing: true })}>Chỉnh sửa</button>
                        <button type="button" className={secondaryButton} onClick={() => setModal({ item, remove: true })}>Xóa</button>
                    </div>
                </>}
            </article>)}</div>}
        {data && <Pagination page={page} last={Math.max(data.last_page, page)} onChange={value => setParams(current => {
            current.set("page", String(value)); return current;
        })} />}
        {modal && (modal.remove ? <AccountDialog title="Xóa đánh giá?" onClose={() => setModal(null)} busy={busy}>
            <p className="mb-3 text-sm text-gray-600">Bạn có thể viết đánh giá mới sau khi xóa đánh giá này.</p>
            {failure && <p role="alert" className="mb-3 text-sm text-red-700">{failure}</p>}
            <div className="flex justify-end gap-2">
                <button type="button" className={secondaryButton} disabled={busy} onClick={() => setModal(null)}>Giữ lại</button>
                <button type="button" className={primaryButton} disabled={busy} onClick={() => run(() => reviewApi.remove(modal.item.id), saved)}>Xóa đánh giá</button>
            </div>
        </AccountDialog> : <ReviewForm item={modal.item} editing={modal.editing} saved={saved} close={() => setModal(null)} notify={notify} />)}
    </>;
}
