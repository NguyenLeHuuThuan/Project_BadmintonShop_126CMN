import { useEffect, useState } from "react";
import {
  SELLER_PRODUCT_BRANDS,
  SELLER_PRODUCT_CATEGORIES,
} from "../../../api/Seller/sellerProductApi";

function buildInitialState(product) {
  if (product) {
    return {
      name: product.name ?? "",
      sku: product.sku ?? "",
      category: product.category ?? SELLER_PRODUCT_CATEGORIES[0],
      brand: product.brand ?? SELLER_PRODUCT_BRANDS[0],
      price: product.price ?? "",
      promo_price: product.promo_price ?? "",
      stock: product.stock ?? 0,
      weight_size: product.weight_size ?? "",
      material: product.material ?? "",
      description: product.description ?? "",
    };
  }

  return {
    name: "",
    sku: "",
    category: SELLER_PRODUCT_CATEGORIES[0],
    brand: SELLER_PRODUCT_BRANDS[0],
    price: 3990000,
    promo_price: 3790000,
    stock: 15,
    weight_size: "4U (83g) / G5",
    material: "HM Graphite + Namd",
    description:
      "Sản phẩm chính hãng SportPro Store, bảo hành theo tiêu chuẩn nhà sản xuất.",
  };
}

export default function SellerProductForm({
  editingProduct = null,
  existingSkus = [],
  onSave,
  onCancel,
}) {
  const [form, setForm] = useState(() => buildInitialState(editingProduct));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setForm(buildInitialState(editingProduct));
    setErrors({});
  }, [editingProduct]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validate = () => {
    const nextErrors = {};
    const trimmedName = form.name.trim();
    const trimmedSku = form.sku.trim();
    const priceNum = Number(form.price);
    const stockNum = Number(form.stock);
    const hasPromo =
      form.promo_price !== "" &&
      form.promo_price !== null &&
      form.promo_price !== undefined;
    const promoNum = hasPromo ? Number(form.promo_price) : null;

    if (!trimmedName) {
      nextErrors.name = "Vui lòng nhập tên sản phẩm.";
    }

    if (!trimmedSku) {
      nextErrors.sku = "Vui lòng nhập mã SKU sản phẩm.";
    } else {
      const normalized = trimmedSku.toLowerCase();
      const editingNormalized = editingProduct?.sku?.toLowerCase();
      const isDuplicate = existingSkus.some(
        (s) => s.toLowerCase() === normalized && s.toLowerCase() !== editingNormalized
      );
      if (isDuplicate) {
        nextErrors.sku = "Mã SKU này đã tồn tại trong cửa hàng.";
      }
    }

    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      nextErrors.price = "Giá bán phải lớn hơn 0.";
    }

    if (
      hasPromo &&
      (!Number.isFinite(promoNum) || promoNum < 0 || promoNum > priceNum)
    ) {
      nextErrors.promo_price =
        "Giá khuyến mãi phải từ 0 đến nhỏ hơn hoặc bằng giá bán.";
    }

    if (
      form.stock === "" ||
      !Number.isFinite(stockNum) ||
      !Number.isInteger(stockNum) ||
      stockNum < 0
    ) {
      nextErrors.stock = "Số lượng tồn kho phải là số nguyên >= 0.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSave({
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category,
      brand: form.brand,
      price: Number(form.price),
      promo_price:
        form.promo_price === "" || form.promo_price === null
          ? null
          : Number(form.promo_price),
      stock: Number(form.stock),
      weight_size: form.weight_size.trim(),
      material: form.material.trim(),
      description: form.description.trim(),
    });
  };

  const inputBaseClass =
    "rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary";

  return (
    <section className="flex flex-col gap-6">
      <h1 className="font-seller-headline text-[22px] font-bold text-seller-secondary">
        {editingProduct ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới"}
      </h1>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-xl bg-seller-surface border border-seller-outline-variant p-6 flex flex-col gap-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Tên sản phẩm *
            </span>
            <input
              type="text"
              value={form.name}
              onChange={(e) => handleChange("name", e.target.value)}
              placeholder="Ví dụ: Vợt Yonex Astrox 88D Pro"
              className={inputBaseClass}
            />
            {errors.name && (
              <span className="text-xs text-seller-error">{errors.name}</span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Mã sản phẩm / SKU *
            </span>
            <input
              type="text"
              value={form.sku}
              onChange={(e) => handleChange("sku", e.target.value)}
              placeholder="SP-YNX-88D"
              className={`${inputBaseClass} font-seller-mono`}
            />
            {errors.sku && (
              <span className="text-xs text-seller-error">{errors.sku}</span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Danh mục
            </span>
            <select
              value={form.category}
              onChange={(e) => handleChange("category", e.target.value)}
              className={inputBaseClass}
            >
              {SELLER_PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Thương hiệu
            </span>
            <select
              value={form.brand}
              onChange={(e) => handleChange("brand", e.target.value)}
              className={inputBaseClass}
            >
              {SELLER_PRODUCT_BRANDS.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-seller-outline-variant pt-4">
          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Giá bán (VNĐ) *
            </span>
            <input
              type="number"
              min="1"
              value={form.price}
              onChange={(e) => handleChange("price", e.target.value)}
              className={`${inputBaseClass} tabular-nums`}
            />
            {errors.price && (
              <span className="text-xs text-seller-error">{errors.price}</span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Giá khuyến mãi (VNĐ)
            </span>
            <input
              type="number"
              min="0"
              value={form.promo_price}
              onChange={(e) => handleChange("promo_price", e.target.value)}
              className={`${inputBaseClass} tabular-nums`}
            />
            {errors.promo_price && (
              <span className="text-xs text-seller-error">
                {errors.promo_price}
              </span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Số lượng tồn kho *
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={form.stock}
              onChange={(e) => handleChange("stock", e.target.value)}
              className={`${inputBaseClass} tabular-nums`}
            />
            {errors.stock && (
              <span className="text-xs text-seller-error">{errors.stock}</span>
            )}
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-seller-outline-variant pt-4">
          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Trọng lượng / Kích thước
            </span>
            <input
              type="text"
              value={form.weight_size}
              onChange={(e) => handleChange("weight_size", e.target.value)}
              className={inputBaseClass}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Chất liệu
            </span>
            <input
              type="text"
              value={form.material}
              onChange={(e) => handleChange("material", e.target.value)}
              className={inputBaseClass}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
            Mô tả chi tiết
          </span>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => handleChange("description", e.target.value)}
            className={inputBaseClass}
          />
        </label>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className="px-6 py-2.5 rounded-lg bg-seller-primary hover:bg-seller-primary-hover text-white font-seller-headline font-semibold text-sm transition-colors duration-150"
          >
            Lưu sản phẩm
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-6 py-2.5 rounded-lg border border-seller-outline-variant bg-seller-surface text-seller-on-surface font-seller-headline font-semibold text-sm hover:border-seller-primary transition-colors duration-150"
          >
            Hủy
          </button>
        </div>
      </form>
    </section>
  );
}
