import { useEffect, useMemo, useState } from "react";
import { ImagePlus, Plus, Trash2 } from "lucide-react";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function isSafeImageUrl(value) {
  if (!value) return true;
  const trimmed = String(value).trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) {
    return true;
  }
  return /^https?:\/\/\S+$/i.test(trimmed);
}

function buildInitialState(product, categories) {
  if (product) {
    const specs =
      product.specifications && typeof product.specifications === "object"
        ? product.specifications
        : {};
    return {
      name: product.name ?? "",
      sku: product.sku ?? "",
      category_id: product.category_id ? String(product.category_id) : "",
      brand_id: product.brand_id ? String(product.brand_id) : "",
      base_price: product.base_price ?? product.price ?? "",
      sale_price: product.sale_price ?? product.promo_price ?? "",
      stock_quantity: product.stock_quantity ?? product.stock ?? 0,
      weight_size: product.weight_size ?? specs.weight_size ?? specs.weight ?? "",
      material: product.material ?? specs.material ?? "",
      description: product.description ?? "",
      thumbnail: product.thumbnail ?? product.image ?? "",
      is_featured: Boolean(product.is_featured),
      status: product.status ?? "active",
      variants: Array.isArray(product.variants)
        ? product.variants.map((v) => ({
            id: v.id ?? null,
            sku: v.sku ?? "",
            variant_name: v.variant_name ?? "",
            weight_grip: v.weight_grip ?? "",
            size: v.size ?? "",
            color: v.color ?? "",
            price: v.price ?? "",
            stock_quantity: v.stock_quantity ?? 0,
            is_active: v.is_active !== false,
          }))
        : [],
    };
  }

  return {
    name: "",
    sku: "",
    category_id: categories[0]?.id ? String(categories[0].id) : "",
    brand_id: "",
    base_price: "",
    sale_price: "",
    stock_quantity: 0,
    weight_size: "",
    material: "",
    description: "",
    thumbnail: "",
    is_featured: false,
    status: "active",
    variants: [],
  };
}

export default function SellerProductForm({
  editingProduct = null,
  categories = [],
  brands = [],
  submitting = false,
  serverErrors = {},
  onSave,
  onCancel,
}) {
  const [form, setForm] = useState(() => buildInitialState(editingProduct, categories));
  const [errors, setErrors] = useState({});
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [thumbnailPreview, setThumbnailPreview] = useState(
    editingProduct?.thumbnail || editingProduct?.image || ""
  );

  useEffect(() => {
    setForm(buildInitialState(editingProduct, categories));
    setErrors({});
    setThumbnailFile(null);
    setThumbnailPreview(editingProduct?.thumbnail || editingProduct?.image || "");
  }, [editingProduct]);

  useEffect(() => {
    if (!editingProduct && !form.category_id && categories[0]?.id) {
      setForm((prev) => ({ ...prev, category_id: String(categories[0].id) }));
    }
  }, [categories, editingProduct, form.category_id]);

  useEffect(() => {
    if (!thumbnailFile) return undefined;
    const objectUrl = URL.createObjectURL(thumbnailFile);
    setThumbnailPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [thumbnailFile]);

  const activeVariantStockTotal = useMemo(() => {
    if (!form.variants.length) return null;
    return form.variants.reduce((sum, v) => {
      if (!v.is_active) return sum;
      const qty = Number(v.stock_quantity);
      return sum + (Number.isFinite(qty) && qty > 0 ? Math.floor(qty) : 0);
    }, 0);
  }, [form.variants]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field === "thumbnail" && !thumbnailFile) {
      setThumbnailPreview(value);
    }
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setErrors((prev) => ({
        ...prev,
        thumbnail_file: "Chỉ hỗ trợ ảnh JPG, JPEG, PNG hoặc WebP.",
      }));
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrors((prev) => ({
        ...prev,
        thumbnail_file: "Dung lượng ảnh tối đa 3MB.",
      }));
      e.target.value = "";
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.thumbnail_file;
      return next;
    });
    setThumbnailFile(file);
  };

  const handleClearFile = () => {
    setThumbnailFile(null);
    setThumbnailPreview(form.thumbnail || "");
  };

  const handleAddVariant = () => {
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: null,
          sku: prev.sku ? `${prev.sku.trim()}-V${prev.variants.length + 1}` : "",
          variant_name: "",
          weight_grip: "",
          size: "",
          color: "",
          price: prev.sale_price !== "" ? prev.sale_price : prev.base_price || "",
          stock_quantity: 0,
          is_active: true,
        },
      ],
    }));
  };

  const handleVariantChange = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, i) =>
        i === index ? { ...variant, [field]: value } : variant
      ),
    }));
    const errKey = `variants.${index}.${field}`;
    if (errors[errKey]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[errKey];
        return next;
      });
    }
  };

  const handleRemoveVariant = (index) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }));
  };

  const mergedError = (key) => errors[key] || serverErrors[key] || "";

  const validate = () => {
    const nextErrors = {};
    const trimmedName = form.name.trim();
    const trimmedSku = form.sku.trim();
    const priceNum = Number(form.base_price);
    const hasPromo =
      form.sale_price !== "" && form.sale_price !== null && form.sale_price !== undefined;
    const promoNum = hasPromo ? Number(form.sale_price) : null;
    const stockNum = Number(
      activeVariantStockTotal !== null ? activeVariantStockTotal : form.stock_quantity
    );

    if (!trimmedName) {
      nextErrors.name = "Vui lòng nhập tên sản phẩm.";
    }
    if (!trimmedSku) {
      nextErrors.sku = "Vui lòng nhập mã SKU sản phẩm.";
    }
    if (!form.category_id) {
      nextErrors.category_id = "Vui lòng chọn danh mục sản phẩm.";
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      nextErrors.base_price = "Giá bán phải lớn hơn 0.";
    }
    if (hasPromo && (!Number.isFinite(promoNum) || promoNum < 0 || promoNum > priceNum)) {
      nextErrors.sale_price = "Giá khuyến mãi phải từ 0 đến nhỏ hơn hoặc bằng giá bán.";
    }
    if (
      activeVariantStockTotal === null &&
      (form.stock_quantity === "" ||
        !Number.isFinite(stockNum) ||
        !Number.isInteger(stockNum) ||
        stockNum < 0)
    ) {
      nextErrors.stock_quantity = "Số lượng tồn kho phải là số nguyên >= 0.";
    }
    if (!thumbnailFile && form.thumbnail.trim() && !isSafeImageUrl(form.thumbnail)) {
      nextErrors.thumbnail = "Đường dẫn ảnh phải bắt đầu bằng /, http:// hoặc https://.";
    }

    const seenSkus = new Set();
    form.variants.forEach((v, index) => {
      const vSku = String(v.sku || "").trim();
      const vName = String(v.variant_name || "").trim();
      const vPrice = Number(v.price);
      const vStock = Number(v.stock_quantity);

      if (!vSku) {
        nextErrors[`variants.${index}.sku`] = "Vui lòng nhập SKU biến thể.";
      } else if (seenSkus.has(vSku.toLowerCase())) {
        nextErrors[`variants.${index}.sku`] = "SKU biến thể bị trùng.";
      } else {
        seenSkus.add(vSku.toLowerCase());
      }

      if (!vName) {
        nextErrors[`variants.${index}.variant_name`] = "Vui lòng nhập tên biến thể.";
      }
      if (!Number.isFinite(vPrice) || vPrice <= 0) {
        nextErrors[`variants.${index}.price`] = "Giá biến thể phải > 0.";
      }
      if (
        v.stock_quantity === "" ||
        !Number.isFinite(vStock) ||
        !Number.isInteger(vStock) ||
        vStock < 0
      ) {
        nextErrors[`variants.${index}.stock_quantity`] = "Tồn kho phải là số nguyên >= 0.";
      }
    });

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (submitting || !validate()) return;

    const existingSpecs =
      editingProduct?.specifications && typeof editingProduct.specifications === "object"
        ? { ...editingProduct.specifications }
        : {};
    if (form.weight_size.trim()) {
      existingSpecs.weight_size = form.weight_size.trim();
    } else {
      delete existingSpecs.weight_size;
    }
    if (form.material.trim()) {
      existingSpecs.material = form.material.trim();
    } else {
      delete existingSpecs.material;
    }

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      category_id: Number(form.category_id),
      brand_id: form.brand_id ? Number(form.brand_id) : null,
      base_price: Number(form.base_price),
      sale_price:
        form.sale_price === "" || form.sale_price === null ? null : Number(form.sale_price),
      stock_quantity:
        activeVariantStockTotal !== null
          ? activeVariantStockTotal
          : Number(form.stock_quantity),
      specifications: existingSpecs,
      description: form.description.trim() || null,
      thumbnail: form.thumbnail.trim() || null,
      is_featured: Boolean(form.is_featured),
      status: form.status,
      variants: form.variants.map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        sku: v.sku.trim(),
        variant_name: v.variant_name.trim(),
        weight_grip: v.weight_grip.trim() || null,
        size: v.size.trim() || null,
        color: v.color.trim() || null,
        price: Number(v.price),
        stock_quantity: Number(v.stock_quantity),
        is_active: Boolean(v.is_active),
      })),
    };

    onSave(payload, thumbnailFile);
  };

  const inputBaseClass =
    "rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary disabled:opacity-60";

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
              disabled={submitting}
              onChange={(e) => handleChange("name", e.target.value)}
              placeholder="Ví dụ: Vợt Yonex Astrox 88D Pro"
              className={inputBaseClass}
            />
            {mergedError("name") && (
              <span className="text-xs text-seller-error">{mergedError("name")}</span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Mã sản phẩm / SKU *
            </span>
            <input
              type="text"
              value={form.sku}
              disabled={submitting}
              onChange={(e) => handleChange("sku", e.target.value)}
              placeholder="SP-YNX-88D"
              className={`${inputBaseClass} font-seller-mono`}
            />
            {mergedError("sku") && (
              <span className="text-xs text-seller-error">{mergedError("sku")}</span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Danh mục *
            </span>
            <select
              value={form.category_id}
              disabled={submitting}
              onChange={(e) => handleChange("category_id", e.target.value)}
              className={inputBaseClass}
            >
              <option value="">-- Chọn danh mục --</option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>
            {mergedError("category_id") && (
              <span className="text-xs text-seller-error">{mergedError("category_id")}</span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Thương hiệu
            </span>
            <select
              value={form.brand_id}
              disabled={submitting}
              onChange={(e) => handleChange("brand_id", e.target.value)}
              className={inputBaseClass}
            >
              <option value="">-- Không chọn --</option>
              {brands.map((brand) => (
                <option key={brand.id} value={String(brand.id)}>
                  {brand.name}
                </option>
              ))}
            </select>
            {mergedError("brand_id") && (
              <span className="text-xs text-seller-error">{mergedError("brand_id")}</span>
            )}
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 border-t border-seller-outline-variant pt-4">
          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Giá bán (VNĐ) *
            </span>
            <input
              type="number"
              min="1"
              value={form.base_price}
              disabled={submitting}
              onChange={(e) => handleChange("base_price", e.target.value)}
              placeholder="Ví dụ: 3990000"
              className={`${inputBaseClass} tabular-nums`}
            />
            {mergedError("base_price") && (
              <span className="text-xs text-seller-error">{mergedError("base_price")}</span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Giá khuyến mãi (VNĐ)
            </span>
            <input
              type="number"
              min="0"
              value={form.sale_price}
              disabled={submitting}
              onChange={(e) => handleChange("sale_price", e.target.value)}
              placeholder="Để trống nếu không giảm"
              className={`${inputBaseClass} tabular-nums`}
            />
            {mergedError("sale_price") && (
              <span className="text-xs text-seller-error">{mergedError("sale_price")}</span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Tồn kho *
            </span>
            <input
              type="number"
              min="0"
              step="1"
              disabled={submitting || activeVariantStockTotal !== null}
              value={
                activeVariantStockTotal !== null
                  ? activeVariantStockTotal
                  : form.stock_quantity
              }
              onChange={(e) => handleChange("stock_quantity", e.target.value)}
              className={`${inputBaseClass} tabular-nums`}
            />
            {activeVariantStockTotal !== null && (
              <span className="text-[11px] text-seller-on-surface-variant">
                Tự cộng từ các biến thể đang bật.
              </span>
            )}
            {mergedError("stock_quantity") && (
              <span className="text-xs text-seller-error">{mergedError("stock_quantity")}</span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Trạng thái
            </span>
            <select
              value={form.status}
              disabled={submitting}
              onChange={(e) => handleChange("status", e.target.value)}
              className={inputBaseClass}
            >
              <option value="active">Đang bán</option>
              <option value="draft">Bản nháp</option>
              <option value="out_of_stock">Hết hàng</option>
              <option value="archived">Đang ẩn</option>
            </select>
            {mergedError("status") && (
              <span className="text-xs text-seller-error">{mergedError("status")}</span>
            )}
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-seller-outline-variant pt-4">
          <div className="flex flex-col gap-2">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
              Ảnh đại diện sản phẩm
            </span>
            <div className="flex items-start gap-3">
              {thumbnailPreview ? (
                <img
                  src={thumbnailPreview}
                  alt="Xem trước"
                  className="w-20 h-20 rounded-lg object-cover border border-seller-outline-variant bg-seller-surface-container shrink-0"
                />
              ) : (
                <div className="w-20 h-20 rounded-lg border border-dashed border-seller-outline-variant bg-seller-surface-low flex items-center justify-center text-seller-outline shrink-0">
                  <ImagePlus className="w-6 h-6" aria-hidden="true" />
                </div>
              )}
              <div className="flex-1 flex flex-col gap-2 min-w-0">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={submitting}
                  onChange={handleFileChange}
                  className="text-xs text-seller-on-surface file:mr-3 file:rounded file:border file:border-seller-outline-variant file:bg-seller-surface file:px-3 file:py-1.5 file:text-xs file:font-semibold"
                />
                {thumbnailFile && (
                  <button
                    type="button"
                    onClick={handleClearFile}
                    className="self-start text-xs text-seller-error hover:underline"
                  >
                    Bỏ tệp vừa chọn ({thumbnailFile.name})
                  </button>
                )}
                <input
                  type="text"
                  value={form.thumbnail}
                  disabled={submitting}
                  onChange={(e) => handleChange("thumbnail", e.target.value)}
                  placeholder="Hoặc nhập URL ảnh (https://... hoặc /images/...)"
                  className={inputBaseClass}
                />
                {mergedError("thumbnail_file") && (
                  <span className="text-xs text-seller-error">
                    {mergedError("thumbnail_file")}
                  </span>
                )}
                {mergedError("thumbnail") && (
                  <span className="text-xs text-seller-error">{mergedError("thumbnail")}</span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
                Trọng lượng / Kích thước
              </span>
              <input
                type="text"
                value={form.weight_size}
                disabled={submitting}
                onChange={(e) => handleChange("weight_size", e.target.value)}
                placeholder="Ví dụ: 4U / G5 hoặc Size 40 - 43"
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
                disabled={submitting}
                onChange={(e) => handleChange("material", e.target.value)}
                placeholder="Ví dụ: HM Graphite + Namd"
                className={inputBaseClass}
              />
            </label>

            <label className="inline-flex items-center gap-2 text-sm text-seller-on-surface cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={form.is_featured}
                disabled={submitting}
                onChange={(e) => handleChange("is_featured", e.target.checked)}
                className="rounded accent-seller-primary"
              />
              <span className="font-seller-headline font-semibold text-xs">
                Đánh dấu sản phẩm nổi bật
              </span>
            </label>
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-seller-headline font-semibold text-xs text-seller-on-surface">
            Mô tả chi tiết
          </span>
          <textarea
            rows={4}
            value={form.description}
            disabled={submitting}
            onChange={(e) => handleChange("description", e.target.value)}
            placeholder="Nhập mô tả chi tiết sản phẩm..."
            className={inputBaseClass}
          />
          {mergedError("description") && (
            <span className="text-xs text-seller-error">{mergedError("description")}</span>
          )}
        </label>

        <div className="border-t border-seller-outline-variant pt-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-seller-headline font-semibold text-sm text-seller-secondary">
                Biến thể sản phẩm ({form.variants.length})
              </h2>
              <p className="text-xs text-seller-on-surface-variant">
                Quản lý phiên bản trọng lượng, kích cỡ, màu sắc và tồn kho riêng từng biến thể.
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleAddVariant}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-seller-outline-variant bg-seller-surface font-seller-headline font-semibold text-xs text-seller-primary hover:border-seller-primary disabled:opacity-60"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Thêm biến thể</span>
            </button>
          </div>

          {form.variants.length === 0 ? (
            <p className="text-xs text-seller-on-surface-variant bg-seller-surface-low border border-dashed border-seller-outline-variant rounded-lg p-4">
              Chưa có biến thể. Tồn kho sẽ được quản lý trực tiếp theo số lượng sản phẩm chính.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {form.variants.map((variant, index) => (
                <div
                  key={variant.id ?? `new-${index}`}
                  className="rounded-lg border border-seller-outline-variant bg-seller-surface-low p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-start"
                >
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold">SKU *</span>
                    <input
                      type="text"
                      value={variant.sku}
                      disabled={submitting}
                      onChange={(e) => handleVariantChange(index, "sku", e.target.value)}
                      className={`${inputBaseClass} font-seller-mono text-xs`}
                    />
                    {mergedError(`variants.${index}.sku`) && (
                      <span className="text-[11px] text-seller-error">
                        {mergedError(`variants.${index}.sku`)}
                      </span>
                    )}
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold">Tên biến thể *</span>
                    <input
                      type="text"
                      value={variant.variant_name}
                      disabled={submitting}
                      placeholder="4U-G5 / Đỏ"
                      onChange={(e) =>
                        handleVariantChange(index, "variant_name", e.target.value)
                      }
                      className={`${inputBaseClass} text-xs`}
                    />
                    {mergedError(`variants.${index}.variant_name`) && (
                      <span className="text-[11px] text-seller-error">
                        {mergedError(`variants.${index}.variant_name`)}
                      </span>
                    )}
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold">Trọng lượng / Size</span>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={variant.weight_grip}
                        disabled={submitting}
                        placeholder="4U-G5"
                        onChange={(e) =>
                          handleVariantChange(index, "weight_grip", e.target.value)
                        }
                        className={`${inputBaseClass} w-1/2 text-xs`}
                      />
                      <input
                        type="text"
                        value={variant.size}
                        disabled={submitting}
                        placeholder="Size"
                        onChange={(e) => handleVariantChange(index, "size", e.target.value)}
                        className={`${inputBaseClass} w-1/2 text-xs`}
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold">Màu sắc</span>
                    <input
                      type="text"
                      value={variant.color}
                      disabled={submitting}
                      placeholder="Xanh navy"
                      onChange={(e) => handleVariantChange(index, "color", e.target.value)}
                      className={`${inputBaseClass} text-xs`}
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold">Giá (VNĐ) *</span>
                    <input
                      type="number"
                      min="1"
                      value={variant.price}
                      disabled={submitting}
                      onChange={(e) => handleVariantChange(index, "price", e.target.value)}
                      className={`${inputBaseClass} tabular-nums text-xs`}
                    />
                    {mergedError(`variants.${index}.price`) && (
                      <span className="text-[11px] text-seller-error">
                        {mergedError(`variants.${index}.price`)}
                      </span>
                    )}
                  </label>

                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold">Tồn kho *</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={variant.stock_quantity}
                        disabled={submitting}
                        onChange={(e) =>
                          handleVariantChange(index, "stock_quantity", e.target.value)
                        }
                        className={`${inputBaseClass} w-full tabular-nums text-xs`}
                      />
                      <button
                        type="button"
                        disabled={submitting}
                        aria-label={`Xóa biến thể ${index + 1}`}
                        onClick={() => handleRemoveVariant(index)}
                        className="p-2 rounded border border-seller-outline-variant text-seller-error hover:bg-seller-error-container disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={variant.is_active}
                        disabled={submitting}
                        onChange={(e) =>
                          handleVariantChange(index, "is_active", e.target.checked)
                        }
                        className="rounded accent-seller-primary"
                      />
                      <span>Đang bán</span>
                    </label>
                    {mergedError(`variants.${index}.stock_quantity`) && (
                      <span className="text-[11px] text-seller-error">
                        {mergedError(`variants.${index}.stock_quantity`)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-lg bg-seller-primary hover:bg-seller-primary-hover text-white font-seller-headline font-semibold text-sm transition-colors duration-150 disabled:opacity-60"
          >
            {submitting
              ? "Đang lưu..."
              : editingProduct
              ? "Cập nhật sản phẩm"
              : "Lưu sản phẩm"}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="px-6 py-2.5 rounded-lg border border-seller-outline-variant bg-seller-surface text-seller-on-surface font-seller-headline font-semibold text-sm hover:border-seller-primary transition-colors duration-150 disabled:opacity-60"
          >
            Hủy
          </button>
        </div>
      </form>
    </section>
  );
}
