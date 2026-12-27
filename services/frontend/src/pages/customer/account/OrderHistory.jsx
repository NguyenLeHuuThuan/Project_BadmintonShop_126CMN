import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { orderApi } from "../../../api/Customer/accountApi";
import { AccountDialog, EmptyState, Field, FilterTabs, inputClass, LoadState, Pagination, PanelHeading, primaryButton, ProductSummary, secondaryButton } from "../../../components/common/Customer/AccountUI";
import { formatPrice } from "../../../utils/formatCurrency";
import { useAccountAction, useAccountQuery } from "./useAccountData";

const statusLabels = { pending: "Chờ xác nhận", confirmed: "Đang xử lý", shipping: "Đang giao", delivered: "Hoàn thành", cancelled: "Đã hủy" };
const paymentLabels = { paid: "Đã thanh toán", unpaid: "Chưa thanh toán", refunded: "Đã hoàn tiền", failed: "Thanh toán thất bại" };
const tones = {
    pending: "bg-amber-50 text-amber-800", confirmed: "bg-indigo-50 text-indigo-800", shipping: "bg-sky-50 text-sky-800",
    delivered: "bg-emerald-50 text-emerald-800", cancelled: "bg-rose-50 text-red-800",
    paid: "bg-emerald-50 text-emerald-800", unpaid: "bg-amber-50 text-amber-800", refunded: "bg-slate-100 text-slate-700", failed: "bg-rose-50 text-red-800",
};
const reasons = ["Đặt nhầm sản phẩm", "Muốn đổi địa chỉ giao hàng", "Không còn nhu cầu", "Lý do khác"];
const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const formatDate = value => value ? dateTime.format(new Date(value.replace(" ", "T"))) : "";
const canReview = order => order.order_status === "delivered" && order.items.some(item =>
    item.product && !order.reviews.some(review => review.product_id === item.product_id));

function Badge({ status, labels = statusLabels }) {
    return <span className={"inline-flex rounded-full px-2.5 py-1 text-xs font-semibold " + (tones[status] ?? "bg-slate-100 text-slate-700")}>
        {labels[status] ?? status}
    </span>;
}

function OrderDetails({ order, close }) {
    const timestamp = order.cancelled_at || order.delivered_at;
    const totals = [["Tạm tính", order.subtotal], ["Phí vận chuyển", order.shipping_fee],
        ["Giảm giá", -Number(order.discount_amount)], ["Tổng tiền", order.total_amount]];
    return <AccountDialog title={"Chi tiết đơn " + order.order_code} onClose={close}>
        <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
                <Badge status={order.order_status} /><Badge status={order.payment_status} labels={paymentLabels} />
                <span className="text-sm text-gray-600">{order.payment_method.toUpperCase()}</span>
            </div>
            <section>
                <h3 className="mb-1 font-semibold">Địa chỉ nhận hàng</h3>
                <p className="break-words text-sm">{order.shipping_name} · {order.shipping_phone}</p>
                <p className="break-words text-sm text-gray-600">{order.shipping_address}</p>
                <p className="mt-2 break-words text-sm">Mã vận đơn: {order.tracking_code || "Chưa có"}</p>
            </section>
            <div className="space-y-3 border-y border-gray-100 py-3">{order.items.map(item =>
                <div key={item.id} className="flex flex-wrap justify-between gap-2">
                    <ProductSummary item={item} meta={"Số lượng: " + item.quantity} />
                    <span className="text-sm font-medium tabular-nums">{formatPrice(item.line_total)}</span>
                </div>
            )}</div>
            <dl className="space-y-2 text-sm">{totals.map(([label, value]) => <div key={label} className="flex justify-between gap-2">
                <dt>{label}</dt><dd className="font-semibold tabular-nums">{formatPrice(value)}</dd>
            </div>)}</dl>
            <section>
                <h3 className="mb-2 font-semibold">Tiến trình đơn hàng</h3>
                <ol className="space-y-3 border-l-2 border-rose-100 pl-3 text-sm">
                    <li><p>Đã đặt hàng</p><p className="text-xs text-gray-600">{formatDate(order.created_at)}</p></li>
                    <li><p>{statusLabels[order.order_status]}</p>
                        {timestamp && <p className="text-xs text-gray-600">{formatDate(timestamp)}</p>}
                        {order.cancellation_reason && <p className="text-xs text-gray-600">{order.cancellation_reason}</p>}
                    </li>
                </ol>
            </section>
        </div>
    </AccountDialog>;
}

export default function OrderHistory({ notify }) {
    const [status, setStatus] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [modal, setModal] = useState(null);
    const [reason, setReason] = useState("");
    const navigate = useNavigate();
    const { data, error, reload } = useAccountQuery(orderApi.list, { status, search: search.trim(), page });
    const { busy, errors, failure, run } = useAccountAction(notify);
    const counts = data?.counts;
    const count = key => counts ? " (" + (key ? counts[key] ?? 0 : Object.values(counts).reduce((sum, value) => sum + Number(value), 0)) + ")" : "";
    const orders = data?.orders;
    return <>
        <PanelHeading title="Lịch sử đơn hàng" />
        <FilterTabs label="Trạng thái đơn" active={status} onChange={value => { setStatus(value); setPage(1); }}
            options={[["", "Tất cả" + count("")], ...Object.entries(statusLabels).map(([key, label]) => [key, label + count(key)])]} />
        <label className="relative mb-4 mt-2 block">
            <Search className="pointer-events-none absolute left-3 top-3 size-4 text-gray-400" aria-hidden="true" />
            <input type="search" aria-label="Tìm đơn hàng" placeholder="Tìm theo mã đơn hoặc tên sản phẩm" value={search} maxLength={100}
                onChange={event => { setSearch(event.target.value); setPage(1); }} className={inputClass + " pl-10"} />
        </label>
        {!orders ? <LoadState error={error} retry={reload} /> : !orders.data.length ? <>
            <EmptyState title="Không có đơn hàng phù hợp">Chọn trạng thái khác hoặc thử tìm theo mã đơn.</EmptyState>
            {page > 1 && <button type="button" className={secondaryButton + " mt-3"} onClick={() => setPage(1)}>Về trang đầu</button>}
        </> : <div className="space-y-4">{orders.data.map(order => <article key={order.id} className="rounded-xl border border-gray-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h3 className="break-all font-mono font-bold">{order.order_code}</h3>
                    <p className="text-xs text-gray-600">{formatDate(order.created_at)}</p>
                </div>
                <Badge status={order.order_status} />
            </div>
            <div className="my-3 space-y-3 border-y border-gray-100 py-3">{order.items.slice(0, 2).map(item =>
                <ProductSummary key={item.id} item={item} meta={"Số lượng: " + item.quantity} />)}
                {order.items.length > 2 && <p className="text-xs text-gray-600">+{order.items.length - 2} sản phẩm khác</p>}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="flex flex-wrap items-center gap-2"><span>{order.payment_method.toUpperCase()}</span>
                    <Badge status={order.payment_status} labels={paymentLabels} />
                </div>
                <p>Tổng tiền <strong className="ml-1 tabular-nums text-red-700">{formatPrice(order.total_amount)}</strong></p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={secondaryButton} onClick={() => setModal({ order })}>Xem chi tiết</button>
                {order.order_status === "pending" && ["unpaid", "failed"].includes(order.payment_status)
                    && <button type="button" className={secondaryButton} disabled={busy} onClick={() => { setReason(""); setModal({ order, cancel: true }); }}>Hủy đơn</button>}
                <button type="button" className={secondaryButton} disabled={busy || !order.items.some(item => item.product)}
                    onClick={() => run(() => orderApi.reorder(order.id), response => navigate("/cart", { state: { notice: response.message } }))}>Mua lại</button>
                {canReview(order) && <Link className={primaryButton} to={"/profile/reviews?order=" + order.id}>Đánh giá</Link>}
            </div>
        </article>)}</div>}
        {orders && <Pagination page={page} last={orders.last_page} onChange={setPage} />}
        {modal && (modal.cancel ? <AccountDialog title={"Hủy đơn " + modal.order.order_code + "?"} onClose={() => setModal(null)} busy={busy}>
            <form onSubmit={event => { event.preventDefault(); run(() => orderApi.cancel(modal.order.id, reason), () => { setModal(null); reload(); }); }}>
                <Field label="Lý do hủy" error={errors.reason}>{props => <select {...props} required disabled={busy} value={reason} onChange={event => setReason(event.target.value)}>
                    <option value="">Chọn lý do</option>{reasons.map(value => <option key={value}>{value}</option>)}
                </select>}</Field>
                {failure && <p role="alert" className="mt-2 text-sm text-red-700">{failure}</p>}
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                    <button type="button" className={secondaryButton} onClick={() => setModal(null)} disabled={busy}>Giữ đơn</button>
                    <button type="submit" className={primaryButton} disabled={busy || !reason}>Xác nhận hủy</button>
                </div>
            </form>
        </AccountDialog> : <OrderDetails order={modal.order} close={() => setModal(null)} />)}
    </>;
}
