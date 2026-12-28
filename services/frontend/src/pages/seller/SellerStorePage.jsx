import { useState, useEffect, useRef } from "react";
import { Star, Store, ImagePlus } from "lucide-react";
import SellerLayout from "../../layouts/Seller/SellerLayout";
import SellerStorePageApi from "../../api/Seller/SellerStorePageApi";
import { readAuthSession } from "../../api/authApi";
const EMPTY_FORM = {
    name: "",
    status: "active",
    email: "",
    phone: "",
    address: "",
};

const formatVND = (value = 0) =>
    `${new Intl.NumberFormat("vi-VN").format(value)} VNĐ`;

export default function SellerStorePage() {
    const [store, setStore] = useState(null);
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [toasts, setToasts] = useState([]);
    const fileInputRef = useRef(null);

    const addToast = (message) => {
        const id = Date.now() + Math.random();
        setToasts((prev) => [...prev, { id, message }]);
        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 3000);
    };

    useEffect(() => {
        const fetchStore = async () => {
            setLoading(true);
            try {
                const session = await readAuthSession();
                const sellerId = session?.user?.id;
                const res = await SellerStorePageApi.getStore(sellerId);
                const data = res?.data || res;
                if (data) {
                    setStore(data);
                    setFormData({
                        name: data.name || "",
                        status: data.status || "active",
                        email: data.email || "",
                        phone: data.phone || "",
                        address: data.address || "",
                    });
                }
            } catch (error) {
                console.error("Lỗi khi tải thông tin cửa hàng:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchStore();
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!store) return;

        setSaving(true);
        try {
            const { name, status, phone, address } = formData;
            const res = await SellerStorePageApi.updateStore({ name, status, phone, address }, store.id);
            const updated = res?.data || { ...store, ...formData };
            setStore(updated);
            addToast("Đã lưu thay đổi thông tin cửa hàng");
        } catch (error) {
            console.error("Lỗi khi lưu thông tin cửa hàng:", error);
            addToast("Lưu thất bại, vui lòng kiểm tra lại dữ liệu");
        } finally {
            setSaving(false);
        }
    };

    const handleAvatarChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file || !store) return;

        try {
            const res = await SellerStorePageApi.updateAvatar(file, store.id);
            const newAvatar = res?.avatar;
            if (newAvatar) {
                setStore((prev) => ({ ...prev, avatar: newAvatar }));
            }
            addToast("Đã cập nhật ảnh bìa cửa hàng");
        } catch (error) {
            console.error("Lỗi khi tải ảnh bìa:", error);
            addToast("Tải ảnh bìa thất bại");
        } finally {
            e.target.value = "";
        }
    };

    const isActive = store?.status === "active";

    return (
        <SellerLayout breadcrumb="Thông tin cửa hàng" toasts={toasts}>
            {/* Tiêu đề trang */}
            <div>
                <h1 className="font-seller-headline text-2xl font-bold text-seller-secondary">
                    Thông tin cửa hàng
                </h1>
                <p className="font-seller-body text-sm text-seller-on-surface-variant mt-1">
                    Quản lý hồ sơ, thông tin liên hệ và xem chỉ số hoạt động của cửa hàng
                </p>
            </div>

            {loading ? (
                <div className="rounded-xl bg-seller-surface border border-seller-outline-variant p-8 text-center font-seller-body text-sm text-seller-on-surface-variant">
                    Đang tải thông tin cửa hàng...
                </div>
            ) : !store ? (
                <div className="rounded-xl bg-seller-surface border border-seller-outline-variant p-8 text-center flex flex-col items-center gap-2">
                    <Store
                        className="w-8 h-8 text-seller-on-surface-variant"
                        aria-hidden="true"
                    />
                    <p className="font-seller-headline font-semibold text-sm text-seller-secondary">
                        Chưa tải được thông tin cửa hàng
                    </p>
                    <p className="font-seller-body text-xs text-seller-on-surface-variant">
                        Kiểm tra lại API GET /api/seller/store bên Laravel.
                    </p>
                </div>
            ) : (
                <>
                    {/* Banner cửa hàng + 4 KPI */}
                    <section className="rounded-xl bg-seller-surface border border-seller-outline-variant overflow-hidden">
                        <div className="relative h-44 sm:h-48 w-full bg-seller-secondary">
                            {store.avatar && (
                                <img
                                    src={store.avatar}
                                    alt={store.name}
                                    className="w-full h-full object-cover opacity-55"
                                />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-seller-secondary/90 via-seller-secondary/30 to-transparent" />

                            <div className="absolute bottom-4 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <span className="w-11 h-11 rounded-lg bg-seller-primary text-white inline-flex items-center justify-center shrink-0">
                                        <Store className="w-5 h-5" aria-hidden="true" />
                                    </span>
                                    <div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h2 className="font-seller-headline font-bold text-lg sm:text-xl text-white">
                                                {store.name}
                                            </h2>
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full font-seller-headline font-semibold text-[11px] ${isActive
                                                    ? "bg-emerald-500/20 text-emerald-100 border border-emerald-300/30"
                                                    : "bg-seller-warning-container text-seller-on-warning-container"
                                                    }`}
                                            >
                                                {isActive ? "Đang hoạt động" : "Tạm ngưng"}
                                            </span>
                                        </div>
                                        <p className="font-seller-body text-xs text-white/80 mt-0.5">
                                            Mã cửa hàng: #{store.id}
                                            {store.created_at ? ` • Ngày tạo: ${store.created_at}` : ""}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="rounded-lg border border-seller-outline-variant bg-seller-bg/50 p-4">
                                <p className="font-seller-body text-xs text-seller-on-surface-variant mb-1">
                                    Doanh thu tích lũy
                                </p>
                                <p className="font-seller-headline font-bold text-base text-seller-primary tabular-nums">
                                    {formatVND(store.revenue)}
                                </p>
                            </div>
                            <div className="rounded-lg border border-seller-outline-variant bg-seller-bg/50 p-4">
                                <p className="font-seller-body text-xs text-seller-on-surface-variant mb-1">
                                    Sản phẩm đang bán
                                </p>
                                <p className="font-seller-headline font-bold text-base text-seller-secondary tabular-nums">
                                    {store.product_count ?? 0} sản phẩm
                                </p>
                            </div>
                            <div className="rounded-lg border border-seller-outline-variant bg-seller-bg/50 p-4">
                                <p className="font-seller-body text-xs text-seller-on-surface-variant mb-1">
                                    Tổng đơn hàng
                                </p>
                                <p className="font-seller-headline font-bold text-base text-seller-secondary tabular-nums">
                                    {store.order_count ?? 0} đơn
                                </p>
                            </div>
                            <div className="rounded-lg border border-seller-outline-variant bg-seller-bg/50 p-4">
                                <p className="font-seller-body text-xs text-seller-on-surface-variant mb-1">
                                    Đánh giá trung bình
                                </p>
                                <p className="font-seller-headline font-bold text-base text-seller-secondary tabular-nums inline-flex items-center gap-1">
                                    {store.rating ?? 0} / 5.0
                                    <Star
                                        className="w-4 h-4 fill-amber-500 text-amber-500"
                                        aria-hidden="true"
                                    />
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Form Chỉnh sửa thông tin cửa hàng */}
                    <section className="rounded-xl bg-seller-surface border border-seller-outline-variant p-6">
                        <h2 className="font-seller-headline text-lg font-bold text-seller-secondary mb-5">
                            Chi tiết & Chỉnh sửa thông tin cửa hàng
                        </h2>

                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block font-seller-headline font-semibold text-xs text-seller-on-surface-variant mb-1.5">
                                        Tên cửa hàng
                                    </label>
                                    <input
                                        type="text"
                                        name="name"
                                        value={formData.name}
                                        onChange={handleChange}
                                        required
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-seller-outline-variant bg-seller-surface font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
                                    />
                                </div>

                                <div>
                                    <label className="block font-seller-headline font-semibold text-xs text-seller-on-surface-variant mb-1.5">
                                        Trạng thái hoạt động
                                    </label>
                                    <select
                                        name="status"
                                        value={formData.status}
                                        onChange={handleChange}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-seller-outline-variant bg-seller-surface font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
                                    >
                                        <option value="active">Đang hoạt động</option>
                                        <option value="inactive">Tạm ngưng</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block font-seller-headline font-semibold text-xs text-seller-on-surface-variant mb-1.5">
                                        Email liên hệ
                                    </label>
                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        readOnly
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-seller-outline-variant bg-seller-surface font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
                                    />
                                </div>

                                <div>
                                    <label className="block font-seller-headline font-semibold text-xs text-seller-on-surface-variant mb-1.5">
                                        Số điện thoại
                                    </label>
                                    <input
                                        type="tel"
                                        name="phone"
                                        value={formData.phone}
                                        onChange={handleChange}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-seller-outline-variant bg-seller-surface font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-seller-headline font-semibold text-xs text-seller-on-surface-variant mb-1.5">
                                    Địa chỉ cửa hàng
                                </label>
                                <input
                                    type="text"
                                    name="address"
                                    value={formData.address}
                                    onChange={handleChange}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-seller-outline-variant bg-seller-surface font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
                                />
                            </div>

                            <div className="flex flex-wrap items-center gap-3 pt-2">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-5 py-2.5 rounded-lg bg-seller-primary hover:bg-seller-primary-hover disabled:opacity-50 text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
                                >
                                    {saving ? "Đang lưu..." : "Lưu thay đổi"}
                                </button>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={handleAvatarChange}
                                    className="hidden"
                                />
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-seller-outline-variant bg-seller-surface text-seller-on-surface font-seller-headline font-semibold text-xs hover:border-seller-primary transition-colors duration-150"
                                >
                                    <ImagePlus className="w-4 h-4" aria-hidden="true" />
                                    Đổi ảnh bìa
                                </button>
                            </div>
                        </form>
                    </section>
                </>
            )}
        </SellerLayout>
    );
}
