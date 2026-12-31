import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Users, Store, Package, ReceiptText, Banknote, Building2 } from "lucide-react";
import { PageHeader } from "./components";
import { formatVND } from "./format";
import sellerDashboardApi from "../api/Seller/sellerDashboardApi";
import {getAdminOrders,ADMIN_ORDER_STATUS_LABELS} from "../api/Admin/adminOrderApi";
import "./dashboard.css";
import {getDashboardSummary, getMonthlyRevenue, getMonthlyOrders, getOrderStatus, getFeaturedProducts} from "../api/Admin/adminDashboardApi";

// Dữ liệu minh họa cho Dashboard, sẽ được thay bằng dữ liệu từ API.
const periods = ["Tháng 12/2026", "Quý 4/2026", "Năm 2026"];
const monthlyRevenue = [360, 480, 610, 655, 740, 820, 910, 1130, 1040, 1400, 1610, 1842.5];
const monthlyOrders = [103, 130, 178, 197, 208, 224, 251, 310, 280, 386, 445, 520];
// Màu hiển thị trạng thái đơn hàng
const orderStatusColors = {
    pending: "amber",
    confirmed: "blue",
    shipping: "blue",
    delivered: "green",
    cancelled: "red"
};
const statuses = ["Hoàn thành", "Đang giao / Xử lý", "Đã hủy"];
const number = value => value.toLocaleString("vi-VN");
const total = values => values.reduce((a, b) => a + b, 0);

function summary(index) {
    const months = [1, 3, 12][index];
    const revenue = total(monthlyRevenue.slice(-months)) * 1000000;
    const orders = total(monthlyOrders.slice(-months));
    const percentages = [[65, 26, 9], [70, 22, 8], [76, 17, 7]][index];
    const cards = [
        ["Khách hàng", 120, "Tài khoản hiện có", Users],
        ["Người bán", 15, "3 chờ duyệt", Store],
        ["Cửa hàng", 1, "Đang hoạt động", Building2],
        ["Sản phẩm", 248, "4 thương hiệu", Package],
        ["Đơn hàng", number(orders), "Trong kỳ", ReceiptText],
        ["Tổng doanh thu", number(+(revenue / 1e9).toFixed(2)) + " tỷ", number(revenue) + " VNĐ", Banknote],
    ];
    return { cards, orders, revenue, percentages };
}

function downloadReport(index) {
    const { cards, revenue, percentages } = summary(index);
    const rows = [
        ["BadmintonShop • Dữ liệu minh họa", periods[index]],
        ...cards.slice(0, 5).map(([name, value]) => [name, value]),
        ["Doanh thu (VNĐ)", revenue],
        ...statuses.map((label, i) => [label, percentages[i] + "%"]),
        [], ["Tháng", "Đơn hàng", "Doanh thu (VNĐ)"],
        ...monthlyOrders.map((count, i) => [i + 1, count, monthlyRevenue[i] * 1000000]).slice(-[1, 3, 12][index]),
    ];
    const csv = rows.map(row => row.map(v => '"' + v + '"').join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    a.download = "bao-cao-mau-" + ["12", "Q4", "nam"][index] + "-2026.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function Trend({
    index,
    bars = false,
    revenueData = [],
    ordersData = []
}) {
    const values = (bars ? ordersData : revenueData)
        .slice(-[6, 3, 12][index]);
    const labels = values.map((_, i) => "T" + (13 - values.length + i));
    const step = 336 / values.length;
    const maxValue = Math.max(...values) || 1;

    const points = values.map((v, i) => [
        step * (i + 0.5),
        142 - 122 * v / maxValue
    ]);
    const title = bars ? "Số lượng đơn hàng" : "Doanh thu theo tháng (triệu VNĐ)";
    return <section>
        <h2>{title}</h2>
        <p>{labels[0]} – T12/2026</p>
        <svg viewBox="0 0 336 172" role="img" aria-label={title + ". " + values.map((v, i) => labels[i] + " " + number(v)).join(", ")}>
            {[22, 62, 102, 142].map(y => <path key={y} d={`M0 ${y}h336`} stroke="#cbd5e1" strokeDasharray={y === 142 ? "0" : "3 3"} />)}
            {!bars && <polyline points={points.join(" ")} fill="none" stroke="#2563eb" strokeWidth="3" />}
            {points.map(([x,y], i) => <g key={x}>
                <title>{labels[i]} · {number(values[i])} {bars ? "đơn" : "triệu VNĐ"}</title>
                {bars ? <rect x={x - step * .29} y={y} width={step * .58} height={142-y} rx="4"
                    fill={i < values.length / 2 ? "#172b4d" : "#2563eb"} /> :
                    <circle cx={x} cy={y} r="5" fill="#2563eb" stroke="white" strokeWidth="2" />}
                <text x={x} y="164" textAnchor="middle" fill="#475569" fontSize="12">{labels[i]}</text>
                {values.length <= 6 && <text x={x} y={y-9} textAnchor="middle" fill="#172b4d" fontSize="12">{number(values[i])}</text>}
            </g>)}
        </svg>
    </section>;
}

export default function Dashboard() {
    const [index, setIndex] = useState(0);
    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [revenueData, setRevenueData] = useState(null);
    const [revenueError, setRevenueError] = useState(false);
    const [ordersData, setOrdersData] = useState(null);
    const [ordersError, setOrdersError] = useState(false);
    const [orderStatusData, setOrderStatusData] = useState(null);
    const [orderStatusError, setOrderStatusError] = useState(false);
    const [recentOrders, setRecentOrders] = useState(null);
    const [recentOrdersError, setRecentOrdersError] = useState(false);
    const [topProducts, setTopProducts] = useState(null);
    const [topProductsError, setTopProductsError] = useState(false);
    const [featuredProducts, setFeaturedProducts] = useState(null);
    const [featuredProductsError, setFeaturedProductsError] = useState(false);
    const { cards: sampleCards } = summary(index);

    // Lấy dữ liệu thống kê từ Backend
    useEffect(() => {
        let active = true;

        async function loadDashboard() {
            try {
                const data = await getDashboardSummary();

                if (active) {
                    setDashboardData(data);
                }
            } catch (err) {
                if (active) {
                    console.error("Lỗi tải Dashboard:", err);
                    setError(true);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadDashboard();

        return () => {
            active = false;
        };
    }, []);
    // Lấy doanh thu theo tháng từ Backend
    useEffect(() => {
        let active = true;

        async function loadMonthlyRevenue() {
            try {
                const data = await getMonthlyRevenue(2026);

                if (active) {
                    const revenues = data.monthly_revenue.map(
                        item => item.revenue / 1000000
                    );

                    setRevenueData(revenues);
                }
            } catch (err) {
                if (active) {
                    console.error("Lỗi tải doanh thu:", err);
                    setRevenueError(true);
                }
            }
        }

        loadMonthlyRevenue();

        return () => {
            active = false;
        };
    }, []);
    // Lấy số lượng đơn hàng theo tháng từ Backend
    useEffect(() => {
        let active = true;

        async function loadMonthlyOrders() {
            try {
                const data = await getMonthlyOrders(2026);

                if (active) {
                    const orders = data.monthly_orders.map(
                        item => item.total_orders
                    );

                    setOrdersData(orders);
                }
            } catch (err) {
                if (active) {
                    console.error("Lỗi tải số lượng đơn hàng:", err);
                    setOrdersError(true);
                }
            }
        }

        loadMonthlyOrders();

        return () => {
            active = false;
        };
    }, []);
    // Lấy thống kê trạng thái đơn hàng từ Backend
useEffect(() => {
    let active = true;

    async function loadOrderStatus() {
        try {
            const data = await getOrderStatus();

            if (active) {
                setOrderStatusData(data);
            }
        } catch (err) {
            if (active) {
                console.error("Lỗi tải trạng thái đơn hàng:", err);
                setOrderStatusError(true);
            }
        }
    }

    loadOrderStatus();

    return () => {
        active = false;
    };
}, []);

// Dữ liệu biểu đồ trạng thái đơn hàng
const orders = orderStatusData?.total_orders ?? 0;

const percentages = [
    orderStatusData?.completed?.percentage ?? 0,
    orderStatusData?.processing?.percentage ?? 0,
    orderStatusData?.cancelled?.percentage ?? 0
];

const [done, pending] = percentages;
// Lấy 4 đơn hàng gần đây nhất
useEffect(() => {
    const controller = new AbortController();

    async function loadRecentOrders() {
        try {
            const response = await getAdminOrders({
                per_page: 4,
                sort_by: "created_at",
                sort_dir: "desc"
            }, controller.signal);

            if (!controller.signal.aborted) {
                setRecentOrders(response.data.orders);
            }
        } catch (err) {
            if (!controller.signal.aborted) {
                console.error("Lỗi tải đơn hàng gần đây:", err);
                setRecentOrdersError(true);
            }
        }
    }

    loadRecentOrders();

    return () => {
        controller.abort();
    };
}, []);
// Lấy 3 sản phẩm bán chạy nhất
useEffect(() => {
    let active = true;

    async function loadTopProducts() {
        try {
            const response = await sellerDashboardApi.getTopProducts(3);

            if (active) {
                setTopProducts(response.data);
            }
        } catch (err) {
            if (active) {
                console.error("Lỗi tải sản phẩm bán chạy:", err);
                setTopProductsError(true);
            }
        }
    }

    loadTopProducts();

    return () => {
        active = false;
    };
}, []);
// Lấy danh sách sản phẩm nổi bật
useEffect(() => {
    let active = true;

    async function loadFeaturedProducts() {
        try {
            const data = await getFeaturedProducts(5);

            if (active) {
                setFeaturedProducts(data);
            }
        } catch (err) {
            if (active) {
                console.error("Lỗi tải sản phẩm nổi bật:", err);
                setFeaturedProductsError(true);
            }
        }
    }

    loadFeaturedProducts();

    return () => {
        active = false;
    };
}, []);
    // Hiển thị số liệu thống kê
    const displayNumber = (value) => {
        if (loading) return "...";
        if (error || value == null) return "—";
        return number(value);
    };

    const cards = [
        [
            "Khách hàng",
            displayNumber(dashboardData?.total_customers),
            "Tài khoản hiện có",
            Users
        ],
        [
            "Người bán",
            displayNumber(dashboardData?.total_sellers),
            "Tài khoản hiện có",
            Store
        ],
        sampleCards[2],
        [
            "Sản phẩm",
            displayNumber(dashboardData?.total_products),
            "Tổng sản phẩm",
            Package
        ],
        [
            "Đơn hàng",
            displayNumber(dashboardData?.total_orders),
            "Tất cả đơn hàng",
            ReceiptText
        ],
        [
    "Tổng doanh thu",
    loading
        ? "..."
        : error || dashboardData?.total_revenue == null
            ? "—"
            : formatVND(dashboardData.total_revenue),
    "Doanh thu toàn thời gian",
    Banknote
],
    ];
    return <div className="nh-dashboard">
        <PageHeader title="Dashboard tổng quan" description={error
                                            ? "Không thể tải dữ liệu thống kê"
                                            : "BadmintonShop · Cửa hàng và báo cáo vẫn dùng dữ liệu minh họa"}
            action={<div className="nh-actions">
                <select aria-label="Kỳ báo cáo" value={index} onChange={e => setIndex(Number(e.target.value))}>
                    {periods.map((label,i) => <option key={label} value={i}>{label}</option>)}
                </select>
                <button onClick={() => downloadReport(index)}><Download size={16}/> Báo cáo</button>
            </div>} />
        <div className="nh-metrics">
            {cards.map(([label, value, note, Symbol], i) => <section key={label}>
                <div><span>{label}</span><Symbol size={17}/></div>
                <strong>{value}</strong>
                <small className={["", "amber", "green"][i]}>{note}</small>
            </section>)}
                    </div>
                    <div className="nh-charts">
                        {revenueError ? (
                <section>
                    <h2>Doanh thu theo tháng (triệu VNĐ)</h2>
                    <p>Không thể tải dữ liệu doanh thu.</p>
                </section>
            ) : revenueData === null ? (
                <section>
                    <h2>Doanh thu theo tháng (triệu VNĐ)</h2>
                    <p>Đang tải dữ liệu...</p>
                </section>
            ) : (
                <Trend index={index} revenueData={revenueData} />
            )}

                        {ordersError ? (
                <section>
                    <h2>Số lượng đơn hàng</h2>
                    <p>Không thể tải dữ liệu đơn hàng.</p>
                </section>
            ) : ordersData === null ? (
                <section>
                    <h2>Số lượng đơn hàng</h2>
                    <p>Đang tải dữ liệu...</p>
                </section>
            ) : (
                <Trend
                    index={index}
                    bars
                    ordersData={ordersData}
                />
            )}
            <section>
    <h2>Trạng thái đơn hàng</h2>

    {orderStatusError ? (
        <p>Không thể tải trạng thái đơn hàng.</p>
    ) : orderStatusData === null ? (
        <p>Đang tải dữ liệu...</p>
    ) : (
        <>
            <div
                className="nh-ring"
                style={{
                    background: orders > 0
                        ? `conic-gradient(
                            #16a34a 0% ${done}%,
                            #2563eb ${done}% ${done + pending}%,
                            #dc2626 ${done + pending}% 100%
                        )`
                        : "#e5e7eb"
                }}
            >
                <b>{number(orders)}</b>
            </div>

            {statuses.map((s, i) => (
                <div className="nh-key" key={s}>
                    <i
                        style={{
                            background: [
                                "#16a34a",
                                "#2563eb",
                                "#dc2626"
                            ][i]
                        }}
                    />

                    {s}

                    <b>{number(percentages[i])}%</b>
                </div>
            ))}
        </>
    )}
</section>
        </div>
        <div className="nh-bottom">
            <section>
                <div className="nh-row"><h2>Đơn hàng gần đây</h2><Link to="/admin/orders">Xem tất cả</Link></div>
                <div className="nh-scroll"><table>
                    <thead><tr>{["Mã đơn","Khách hàng","Tổng tiền","Trạng thái"].map(h => <th key={h}>{h}</th>)}</tr></thead>
                    <tbody>
    {recentOrdersError ? (
        <tr>
            <td colSpan={4} className="empty">
                Không thể tải danh sách đơn hàng.
            </td>
        </tr>
    ) : recentOrders === null ? (
        <tr>
            <td colSpan={4} className="empty">
                Đang tải dữ liệu...
            </td>
        </tr>
    ) : recentOrders.length === 0 ? (
        <tr>
            <td colSpan={4} className="empty">
                Chưa có đơn hàng.
            </td>
        </tr>
    ) : (
        recentOrders.map(order => (
            <tr key={order.id}>
                <td>#{order.order_code}</td>

                <td>
                    {order.customer?.name
                        || order.shipping?.name
                        || "Khách hàng"}
                </td>

                <td>
                    {formatVND(order.total_amount)}
                </td>

                <td>
                    <small
                        className={orderStatusColors[order.order_status]}
                    >
                        {ADMIN_ORDER_STATUS_LABELS[order.order_status]
                            || order.order_status}
                    </small>
                </td>
            </tr>
        ))
    )}
</tbody>
                </table></div>
            </section>
            <div className="nh-side">
                <section>
    <h2>Top sản phẩm bán chạy</h2>

    {topProductsError ? (
        <p>Không thể tải danh sách sản phẩm bán chạy.</p>
    ) : topProducts === null ? (
        <p>Đang tải dữ liệu...</p>
    ) : topProducts.length === 0 ? (
        <p>Chưa có sản phẩm bán chạy.</p>
    ) : (
        topProducts.map(product => (
            <div className="nh-item" key={product.id}>
                <img
                    src={product.image || undefined}
                    alt={product.name}
                    onError={(e) => {
                        e.currentTarget.style.display = "none";
                    }}
                />

                <div>
                    <b>{product.name}</b>
                    <p>Đã bán {number(product.sold)}</p>
                </div>

                <strong>
                    {formatVND(
                        product.promo_price ?? product.price
                    )}
                </strong>
            </div>
        ))
    )}
</section>
                <section>
    <h2>Sản phẩm nổi bật</h2>

    {featuredProductsError ? (
        <p>Không thể tải danh sách sản phẩm nổi bật.</p>
    ) : featuredProducts === null ? (
        <p>Đang tải dữ liệu...</p>
    ) : featuredProducts.length === 0 ? (
        <p>Chưa có sản phẩm nổi bật.</p>
    ) : (
        featuredProducts.map(product => (
            <div className="nh-item" key={product.id}>
                <img
                    src={product.thumbnail || undefined}
                    alt={product.name}
                    onError={(e) => {
                        e.currentTarget.style.display = "none";
                    }}
                />

                <div>
                    <b>{product.name}</b>
                    <p>
                        {product.brand_name || "Chưa có thương hiệu"}
                    </p>
                </div>

                <strong>
                    {formatVND(product.price)}
                </strong>
            </div>
        ))
    )}
</section>
            </div>
        </div>
    </div>;
}
