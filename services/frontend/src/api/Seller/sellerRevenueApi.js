import axiosClient from "./axiosClient";

/**
 * Dữ liệu DEMO cho phân hệ Quản lý Doanh thu & Giao dịch (Seller).
 *
 * Lưu ý kiến trúc:
 * - Tách biệt hoàn toàn khỏi dữ liệu thật; chỉ sử dụng khi chưa kết nối Backend Laravel.
 * - Đối chiếu 1:1 theo các cột thực tế trong `database/badminton_shop.sql`:
 *   + Bảng `payments`: id, order_id, provider ('stripe'|'cod'), transaction_id,
 *     stripe_session_id, stripe_payment_intent_id, amount, currency,
 *     status ('pending'|'succeeded'|'failed'|'refunded'), paid_at, created_at
 *   + Bảng `orders`: id, order_code, shipping_name, subtotal, shipping_fee,
 *     discount_amount, total_amount, payment_method ('cod'|'stripe'),
 *     payment_status ('unpaid'|'paid'|'failed'|'refunded'),
 *     order_status ('pending'|'confirmed'|'shipping'|'delivered'|'cancelled'), created_at
 * - Không thêm các cột không tồn tại trong DB (không có phí sàn, lợi nhuận ròng, thuế, hoa hồng, mã giao dịch ngân hàng).
 */

export const REVENUE_PERIOD_OPTIONS = [
  { key: "today", label: "Hôm nay" },
  { key: "7d", label: "7 ngày qua" },
  { key: "30d", label: "30 ngày qua" },
  { key: "this_month", label: "Tháng này" },
  { key: "custom", label: "Tùy chỉnh" },
];

// Enum chính xác từ cột `payments.status` trong database
export const PAYMENT_STATUS_META = {
  succeeded: {
    label: "Thành công",
    badgeClass: "bg-seller-primary-container text-seller-on-primary-container",
  },
  pending: {
    label: "Đang xử lý",
    badgeClass: "bg-seller-warning-container text-seller-on-warning-container",
  },
  failed: {
    label: "Thất bại",
    badgeClass: "bg-seller-error-container text-seller-on-error-container",
  },
  refunded: {
    label: "Đã hoàn tiền",
    badgeClass: "bg-seller-secondary-container text-seller-secondary",
  },
};

// Enum chính xác từ cột `payments.provider` / `orders.payment_method` trong database
export const PAYMENT_PROVIDER_META = {
  stripe: { label: "Stripe" },
  cod: { label: "COD" },
};

// Enum chính xác từ cột `orders.order_status` trong database
export const ORDER_STATUS_META = {
  pending: { label: "Chờ xác nhận" },
  confirmed: { label: "Đã xác nhận" },
  shipping: { label: "Đang giao hàng" },
  delivered: { label: "Đã giao hàng" },
  cancelled: { label: "Đã hủy" },
};

// Ngày mốc tham chiếu cho dữ liệu demo (khớp thời điểm dự án tháng 12/2026)
export const DEMO_REFERENCE_DATE = "2026-12-26";

// Danh sách giao dịch mẫu đối chiếu theo bảng `payments` JOIN `orders`
export const MOCK_SELLER_TRANSACTIONS = [
  {
    id: 101,
    order_id: 891,
    order_code: "SP-20261226-891",
    shipping_name: "Nguyễn Văn Minh",
    provider: "stripe",
    transaction_id: "TXN-STR-261201",
    amount: 4450000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-12-26 14:22:00",
    created_at: "2026-12-26 14:20:15",
    order: {
      subtotal: 4450000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 4450000,
      payment_method: "stripe",
      payment_status: "paid",
      order_status: "confirmed",
    },
  },
  {
    id: 102,
    order_id: 890,
    order_code: "SP-20261226-890",
    shipping_name: "Trần Thị Lan",
    provider: "cod",
    transaction_id: "TXN-COD-261202",
    amount: 2690000,
    currency: "VND",
    status: "pending",
    paid_at: null,
    created_at: "2026-12-26 10:05:40",
    order: {
      subtotal: 2690000,
      shipping_fee: 30000,
      discount_amount: 30000,
      total_amount: 2690000,
      payment_method: "cod",
      payment_status: "unpaid",
      order_status: "pending",
    },
  },
  {
    id: 103,
    order_id: 889,
    order_code: "SP-20261225-889",
    shipping_name: "Phạm Quốc Bảo",
    provider: "stripe",
    transaction_id: "TXN-STR-251201",
    amount: 3650000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-12-25 18:41:10",
    created_at: "2026-12-25 18:40:00",
    order: {
      subtotal: 3650000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 3650000,
      payment_method: "stripe",
      payment_status: "paid",
      order_status: "shipping",
    },
  },
  {
    id: 104,
    order_id: 888,
    order_code: "SP-20261224-888",
    shipping_name: "Lê Hoàng Phúc",
    provider: "cod",
    transaction_id: "TXN-COD-241201",
    amount: 1780000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-12-24 16:12:00",
    created_at: "2026-12-24 09:15:30",
    order: {
      subtotal: 1780000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 1780000,
      payment_method: "cod",
      payment_status: "paid",
      order_status: "delivered",
    },
  },
  {
    id: 105,
    order_id: 887,
    order_code: "SP-20261223-887",
    shipping_name: "Đỗ Minh Tuấn",
    provider: "stripe",
    transaction_id: "TXN-STR-231201",
    amount: 4290000,
    currency: "VND",
    status: "refunded",
    paid_at: "2026-12-23 11:02:00",
    created_at: "2026-12-23 11:00:00",
    order: {
      subtotal: 4290000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 4290000,
      payment_method: "stripe",
      payment_status: "refunded",
      order_status: "cancelled",
    },
  },
  {
    id: 106,
    order_id: 886,
    order_code: "SP-20261222-886",
    shipping_name: "Võ Thanh Hằng",
    provider: "stripe",
    transaction_id: "TXN-STR-221201",
    amount: 3490000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-12-22 20:15:00",
    created_at: "2026-12-22 20:14:22",
    order: {
      subtotal: 3490000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 3490000,
      payment_method: "stripe",
      payment_status: "paid",
      order_status: "delivered",
    },
  },
  {
    id: 107,
    order_id: 885,
    order_code: "SP-20261221-885",
    shipping_name: "Huỳnh Gia Huy",
    provider: "stripe",
    transaction_id: "TXN-STR-211201",
    amount: 2690000,
    currency: "VND",
    status: "failed",
    paid_at: null,
    created_at: "2026-12-21 15:32:10",
    order: {
      subtotal: 2690000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 2690000,
      payment_method: "stripe",
      payment_status: "failed",
      order_status: "cancelled",
    },
  },
  {
    id: 108,
    order_id: 884,
    order_code: "SP-20261220-884",
    shipping_name: "Bùi Khánh Linh",
    provider: "cod",
    transaction_id: "TXN-COD-201201",
    amount: 5340000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-12-20 17:45:00",
    created_at: "2026-12-20 08:50:00",
    order: {
      subtotal: 5340000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 5340000,
      payment_method: "cod",
      payment_status: "paid",
      order_status: "delivered",
    },
  },
  {
    id: 109,
    order_id: 883,
    order_code: "SP-20261218-883",
    shipping_name: "Ngô Đức Anh",
    provider: "stripe",
    transaction_id: "TXN-STR-181201",
    amount: 890000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-12-18 13:10:00",
    created_at: "2026-12-18 13:09:12",
    order: {
      subtotal: 890000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 890000,
      payment_method: "stripe",
      payment_status: "paid",
      order_status: "delivered",
    },
  },
  {
    id: 110,
    order_id: 882,
    order_code: "SP-20261216-882",
    shipping_name: "Nguyễn Văn Minh",
    provider: "stripe",
    transaction_id: "TXN-STR-161201",
    amount: 4450000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-12-16 09:20:00",
    created_at: "2026-12-16 09:18:45",
    order: {
      subtotal: 4450000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 4450000,
      payment_method: "stripe",
      payment_status: "paid",
      order_status: "delivered",
    },
  },
  {
    id: 111,
    order_id: 881,
    order_code: "SP-20261214-881",
    shipping_name: "Phan Thị Mai",
    provider: "cod",
    transaction_id: "TXN-COD-141201",
    amount: 3650000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-12-14 19:00:00",
    created_at: "2026-12-14 10:12:00",
    order: {
      subtotal: 3650000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 3650000,
      payment_method: "cod",
      payment_status: "paid",
      order_status: "delivered",
    },
  },
  {
    id: 112,
    order_id: 880,
    order_code: "SP-20261210-880",
    shipping_name: "Đặng Quốc Khánh",
    provider: "stripe",
    transaction_id: "TXN-STR-101201",
    amount: 4290000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-12-10 14:05:00",
    created_at: "2026-12-10 14:03:20",
    order: {
      subtotal: 4290000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 4290000,
      payment_method: "stripe",
      payment_status: "paid",
      order_status: "delivered",
    },
  },
  {
    id: 113,
    order_id: 879,
    order_code: "SP-20261205-879",
    shipping_name: "Trương Công Danh",
    provider: "stripe",
    transaction_id: "TXN-STR-051201",
    amount: 2690000,
    currency: "VND",
    status: "refunded",
    paid_at: "2026-12-05 11:30:00",
    created_at: "2026-12-05 11:28:00",
    order: {
      subtotal: 2690000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 2690000,
      payment_method: "stripe",
      payment_status: "refunded",
      order_status: "cancelled",
    },
  },
  {
    id: 114,
    order_id: 878,
    order_code: "SP-20261202-878",
    shipping_name: "Lý Thảo Vy",
    provider: "cod",
    transaction_id: "TXN-COD-021201",
    amount: 3490000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-12-02 16:40:00",
    created_at: "2026-12-02 09:05:00",
    order: {
      subtotal: 3490000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 3490000,
      payment_method: "cod",
      payment_status: "paid",
      order_status: "delivered",
    },
  },
  {
    id: 115,
    order_id: 877,
    order_code: "SP-20261129-877",
    shipping_name: "Vũ Anh Kiệt",
    provider: "stripe",
    transaction_id: "TXN-STR-291101",
    amount: 4450000,
    currency: "VND",
    status: "succeeded",
    paid_at: "2026-11-29 15:18:00",
    created_at: "2026-11-29 15:16:00",
    order: {
      subtotal: 4450000,
      shipping_fee: 0,
      discount_amount: 0,
      total_amount: 4450000,
      payment_method: "stripe",
      payment_status: "paid",
      order_status: "delivered",
    },
  },
];

export function getDateRangeForPeriod(period, customStart, customEnd) {
  const ref = new Date(`${DEMO_REFERENCE_DATE}T00:00:00`);
  const toIso = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  if (period === "today") {
    return { start: DEMO_REFERENCE_DATE, end: DEMO_REFERENCE_DATE };
  }
  if (period === "7d") {
    const start = new Date(ref);
    start.setDate(start.getDate() - 6);
    return { start: toIso(start), end: DEMO_REFERENCE_DATE };
  }
  if (period === "30d") {
    const start = new Date(ref);
    start.setDate(start.getDate() - 29);
    return { start: toIso(start), end: DEMO_REFERENCE_DATE };
  }
  if (period === "this_month") {
    const start = new Date(ref.getFullYear(), ref.getMonth(), 1);
    return { start: toIso(start), end: DEMO_REFERENCE_DATE };
  }
  return {
    start: customStart || "2026-12-01",
    end: customEnd || DEMO_REFERENCE_DATE,
  };
}

export function formatDateVN(isoDateOrTimestamp) {
  if (!isoDateOrTimestamp) return "—";
  const [datePart, timePart] = String(isoDateOrTimestamp).split(" ");
  const [y, m, d] = datePart.split("-");
  if (!y || !m || !d) return isoDateOrTimestamp;
  return timePart ? `${d}/${m}/${y} ${timePart.slice(0, 5)}` : `${d}/${m}/${y}`;
}

export function computeRevenueSummary(transactions) {
  const nonCancelled = transactions.filter(
    (t) => t.order.order_status !== "cancelled"
  );
  const succeeded = transactions.filter((t) => t.status === "succeeded");
  const refunded = transactions.filter((t) => t.status === "refunded");
  const paidOrders = transactions.filter(
    (t) => t.order.payment_status === "paid"
  );

  const totalRevenue = nonCancelled.reduce(
    (sum, t) => sum + (t.order.total_amount || 0),
    0
  );
  const paidRevenue = succeeded.reduce((sum, t) => sum + (t.amount || 0), 0);
  const refundedAmount = refunded.reduce((sum, t) => sum + (t.amount || 0), 0);

  return {
    totalRevenue,
    paidRevenue,
    paidOrdersCount: paidOrders.length,
    totalTransactions: transactions.length,
    succeededTransactions: succeeded.length,
    refundedAmount,
  };
}

export function buildRevenueByDateSeries(transactions) {
  const map = new Map();

  transactions.forEach((tx) => {
    const dateKey = tx.created_at.slice(0, 10);
    if (!map.has(dateKey)) {
      map.set(dateKey, {
        date: dateKey,
        label: `${dateKey.slice(8, 10)}/${dateKey.slice(5, 7)}`,
        ordersCount: 0,
        transactionsCount: 0,
        revenue: 0,
      });
    }
    const row = map.get(dateKey);
    row.transactionsCount += 1;
    if (tx.order.order_status !== "cancelled") {
      row.ordersCount += 1;
    }
    if (tx.status === "succeeded") {
      row.revenue += tx.amount;
    }
  });

  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

const sellerRevenueApi = {
  /**
   * Lấy danh sách giao dịch & doanh thu theo khoảng thời gian (GET /api/seller/revenue)
   */
  getTransactions: (params = {}) => {
    // TODO: Kích hoạt khi Backend Laravel hoàn thiện endpoint /api/seller/revenue
    // return axiosClient.get("/seller/revenue", { params });
    void axiosClient;
    void params;
    return Promise.resolve({
      success: true,
      data: MOCK_SELLER_TRANSACTIONS,
    });
  },
};

export default sellerRevenueApi;
