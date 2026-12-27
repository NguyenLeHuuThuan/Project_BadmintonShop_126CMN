import { useEffect, useRef, useState } from "react";
import { ConfirmModal, DataTable, FilterBar, Icon, KpiCard, KpiGrid, PageHeader, StatusBadge, Toast } from "./components";
import { formatVND, formatDateTime } from "./format";
import OrderDetails from "./OrderDetails";
import { nextStatuses, orderLabels, paymentLabels } from "./orderModel";
import { exportOrders, listOrders, quantity, stores, updateOrders } from "./orderRepository";

const emptyFilters = { search: "", store: "", status: "", payment: "", from: "", to: "" };
const kpis = [
    ["all", "Tổng đơn", "receipt_long", "blue", () => true],
    ["pending", "Chờ xác nhận", "schedule", "amber", o => o.status === "PENDING"],
    ["shipping", "Đang giao", "local_shipping", "blue", o => o.status === "SHIPPING"],
    ["done", "Hoàn thành", "task_alt", "green", o => o.status === "COMPLETED"],
    ["returns", "Đã hủy / Hoàn trả", "assignment_return", "red", o => ["CANCELLED", "RETURN_REQUESTED", "REFUNDED"].includes(o.status)],
    ["revenue", "Doanh thu thực nhận", "account_balance_wallet", "green", o => o.payment_status === "PAID"],
];
const normalize = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d");
function filterOrder(order, filters) {
    const date = new Date(order.created_at);
    const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
    return (!filters.store || String(order.store_id) === filters.store) && (!filters.status || order.status === filters.status) &&
        (!filters.payment || order.payment_status === filters.payment) && (!filters.from || day >= filters.from) && (!filters.to || day <= filters.to) &&
        normalize([order.order_code, order.customer.name, order.customer.phone].join(" ")).includes(normalize(filters.search.trim()));
}
function Options({ label, value, options, onChange }) {
    return <label>{label}<select value={value} onChange={e => onChange(e.target.value)}><option value="">Tất cả</option>
        {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>;
}
function ToolButton({ label, icon, ...props }) {
    return <button type="button" className="icon-btn" title={label} aria-label={label} {...props}><Icon>{icon}</Icon></button>;
}
export default function Orders({ admin }) {
    const [orders, setOrders] = useState(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [filters, setFilters] = useState(emptyFilters);
    const [quick, setQuick] = useState("all");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(8);
    const [ids, setIds] = useState([]);
    const [detail, setDetail] = useState(null);
    const [bulk, setBulk] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [toast, setToast] = useState(null);
    const allRef = useRef(null);
    useEffect(() => {
        let live = true;
        listOrders().then(data => {
            if (live) setOrders(data);
        }).catch(() => {
            if (live) setLoadFailed(true);
        });
        return () => { live = false; };
    }, [loadAttempt]);
    useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(null), 3500); return () => clearTimeout(timer); } }, [toast]);
    const rows = orders || [];
    const activeKpi = kpis.find(k => k[0] === quick);
    const filtered = rows.filter(o => activeKpi[4](o) && filterOrder(o, filters));
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const current = Math.min(page, pages);
    const start = (current - 1) * pageSize;
    const visible = filtered.slice(start, start + pageSize);
    const selected = rows.filter(o => ids.includes(o.id));
    const allChecked = visible.length > 0 && visible.every(o => ids.includes(o.id));
    useEffect(() => { if (allRef.current) allRef.current.indeterminate = !allChecked && visible.some(o => ids.includes(o.id)); }, [allChecked, ids, visible]);
    function filter(changes, kpi = quick) {
        setFilters(changes); setQuick(kpi); setPage(1); setIds([]);
    }
    function field(key, value) { filter({...filters, [key]: value}); }
    function download(data) { exportOrders(data); setToast({text: "Đã xuất " + data.length + " đơn hàng."}); }
    async function update(selectedIds, fields) {
        const data = await updateOrders(selectedIds, fields, admin.id);
        setOrders(data); setIds([]); setToast({text: "Đã cập nhật " + selectedIds.length + " đơn hàng."});
    }
    async function applyBulk() {
        setBusy(true);
        try { await update(ids, {status: bulk}); setBulk(""); }
        catch (err) { setError(err.message); }
        finally { setBusy(false); }
    }
    return <>
        <PageHeader title="Quản lý đơn hàng" description="Dữ liệu mô phỏng · Thay đổi được đặt lại khi tải lại trang."
            action={<button type="button" className="btn" disabled={!filtered.length} onClick={() => download(filtered)}><Icon>download</Icon>Xuất CSV</button>} />
        <KpiGrid label="Lọc nhanh đơn hàng">{kpis.map(([key, label, icon, tone, test]) => {
            const matches = rows.filter(test);
            const value = key === "revenue" ? formatVND(matches.reduce((sum, order) => sum + order.total_amount, 0)) : matches.length;
            return <KpiCard key={key} icon={icon} tone={tone} label={label} value={orders ? value : "—"}
                active={quick === key} onClick={() => filter(emptyFilters, key)} />;
        })}</KpiGrid>
        <FilterBar title="Bộ lọc đơn hàng" onReset={() => filter(emptyFilters, "all")}>
            <label className="find-order">Tìm kiếm<span className="search-input"><Icon>search</Icon><input type="search" placeholder="Mã đơn, tên hoặc SĐT khách hàng" value={filters.search} onChange={e => field("search", e.target.value)}/></span></label>
            <Options label="Cửa hàng" value={filters.store} options={Object.fromEntries(stores.map(s => [s.id, s.name]))} onChange={v => field("store", v)}/>
            <Options label="Trạng thái đơn" value={filters.status} options={orderLabels} onChange={v => field("status", v)}/>
            <Options label="Thanh toán" value={filters.payment} options={paymentLabels} onChange={v => field("payment", v)}/>
            <label>Từ ngày<input type="date" max={filters.to || undefined} value={filters.from} onChange={e => field("from", e.target.value)}/></label>
            <label>Đến ngày<input type="date" min={filters.from || undefined} value={filters.to} onChange={e => field("to", e.target.value)}/></label>
        </FilterBar>
        <section className="ad-card ad-list"><div className="card-title"><h2>Danh sách đơn hàng <span className="count">{filtered.length}</span></h2>
            {quick !== "all" && <button className="filter-chip" onClick={() => filter(filters, "all")}>{activeKpi[1]} <Icon>close</Icon></button>}</div>
            {!!ids.length && <div className="bulk-bar"><b>Đã chọn {ids.length}</b>{[["CONFIRMED", "Xác nhận hàng loạt"], ["PACKING", "Chuyển sang đóng gói"]].map(([s, label]) => <button className="btn" key={s}
                disabled={!selected.every(o => nextStatuses(o).includes(s))} onClick={() => { setError(""); setBulk(s); }}>{label}</button>)}
                <button className="btn" onClick={() => download(selected)}>Xuất danh sách</button><button className="text-link" onClick={() => setIds([])}>Bỏ chọn</button></div>}
            <DataTable label="Danh sách đơn hàng" className="orders-table" columns={[
                <input type="checkbox" aria-label="Chọn cả trang" ref={allRef} checked={allChecked} disabled={!visible.length}
                    onChange={() => setIds(allChecked ? ids.filter(id => !visible.some(o => o.id === id)) : [...new Set([...ids, ...visible.map(o => o.id)])])}/>,
                "Mã đơn", "Khách hàng", "Cửa hàng", "SL", "Tổng tiền", "Thanh toán", "Trạng thái", "Ngày tạo", "Thao tác",
            ]}>
                {visible.map(o => <tr key={o.id}><td><input aria-label={"Chọn " + o.order_code} type="checkbox" checked={ids.includes(o.id)} onChange={e => setIds(e.target.checked ? [...ids, o.id] : ids.filter(id => id !== o.id))}/></td>
                    <td><button className="code" onClick={() => setDetail({id: o.id, mode: "view"})}>{o.order_code}</button></td>
                    <td><b>{o.customer.name}</b><small>{o.customer.phone}</small></td><td>{o.store.name}</td><td>{quantity(o)}</td><td><b>{formatVND(o.total_amount)}</b></td>
                    <td><StatusBadge value={o.payment_status} label={paymentLabels[o.payment_status]}/><small>{o.payment.provider.toUpperCase()}</small></td>
                    <td><StatusBadge value={o.status} label={orderLabels[o.status]}/></td><td>{formatDateTime(o.created_at)}</td>
                    <td><div className="row-tools"><ToolButton label={"Xem " + o.order_code} icon="visibility" onClick={() => setDetail({id: o.id, mode: "view"})}/>
                        <ToolButton label={"Cập nhật " + o.order_code} icon="edit" disabled={!nextStatuses(o).length} onClick={() => setDetail({id: o.id, mode: "edit"})}/>
                        <ToolButton label={"Hủy " + o.order_code} icon="cancel" disabled={!nextStatuses(o).includes("CANCELLED")} onClick={() => setDetail({id: o.id, mode: "cancel"})}/></div></td></tr>)}
                {!visible.length && <tr><td colSpan="10" className="empty">
                    {loadFailed ? <>
                        <p role="alert">Không thể tải đơn hàng.</p>
                        <button type="button" className="text-link" onClick={() => { setLoadFailed(false); setLoadAttempt(loadAttempt + 1); }}>Thử lại</button>
                    </> : <span role="status">{orders ? "Không tìm thấy đơn hàng phù hợp." : "Đang tải đơn hàng…"}</span>}
                </td></tr>}
            </DataTable>
            <footer className="pager"><span>{filtered.length ? start + 1 : 0}–{Math.min(start + pageSize, filtered.length)} trong {filtered.length} đơn</span>
                <label><select aria-label="Số đơn mỗi trang" value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}>{[8, 16, 32].map(n => <option key={n} value={n}>{n} / trang</option>)}</select></label>
                <ToolButton label="Trang trước" icon="chevron_left" disabled={current === 1} onClick={() => setPage(current - 1)}/><b>{current} / {pages}</b>
                <ToolButton label="Trang sau" icon="chevron_right" disabled={current === pages} onClick={() => setPage(current + 1)}/></footer>
        </section>
        {detail && <OrderDetails order={rows.find(o => o.id === detail.id)} mode={detail.mode} onClose={() => setDetail(null)} onUpdate={update}/>}
        {bulk && <ConfirmModal title="Cập nhật đơn đã chọn" onClose={() => setBulk("")} onConfirm={applyBulk} busy={busy} error={error}>
            Chuyển {ids.length} đơn hàng sang “{orderLabels[bulk]}”?
        </ConfirmModal>}
        {toast && <Toast>{toast.text}</Toast>}
    </>;
}
