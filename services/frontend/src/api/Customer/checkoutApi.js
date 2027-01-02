// KAN-49 - Customer Purchase UI
// Dữ liệu mock dùng để kiểm thử giao diện mua hàng

export const SHIPPING_OPTIONS = [
    {
        id: "standard",
        name: "Giao hàng tiêu chuẩn",
        description: "Dự kiến 3 - 5 ngày",
        fee: 30000,
    },
    {
        id: "express",
        name: "Giao hàng nhanh",
        description: "Dự kiến 1 - 2 ngày",
        fee: 50000,
    },
];

export const PAYMENT_OPTIONS = [
    {
        id: "cod",
        name: "Thanh toán khi nhận hàng",
        description: "Thanh toán bằng tiền mặt khi nhận sản phẩm.",
    },
    {
        id: "online",
        name: "Thanh toán trực tuyến (Mock)",
        description: "Mô phỏng phương thức thanh toán trực tuyến.",
    },
];

export const checkoutApi = {
    createOrder: async () => {
        // Chỉ mô phỏng đặt hàng thành công.
        // Không gửi dữ liệu hoặc thực hiện thanh toán thật.

        await new Promise((resolve) => setTimeout(resolve, 600));

        return {
            success: true,
            data: {
                orderCode: `MOCK-${Date.now()}`,
                status: "pending",
            },
        };
    },
};

export default checkoutApi;