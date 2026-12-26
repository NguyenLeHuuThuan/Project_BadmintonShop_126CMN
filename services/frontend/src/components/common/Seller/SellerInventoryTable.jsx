function getInventoryStatus(stock) {
  if (stock === 0) {
    return {
      cls: "bg-seller-error-container text-seller-on-error-container",
      label: "Hết hàng",
    };
  }
  if (stock <= 5) {
    return {
      cls: "bg-seller-warning-container text-seller-on-warning-container",
      label: "Sắp hết hàng",
    };
  }
  return {
    cls: "bg-seller-primary-container text-seller-on-primary-container",
    label: "Còn hàng",
  };
}

export default function SellerInventoryTable({ products = [], onAdjustStock }) {
  const totalCount = products.length;
  const inStockCount = products.filter((p) => p.stock > 5).length;
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= 5).length;
  const outOfStockCount = products.filter((p) => p.stock === 0).length;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-seller-headline text-[22px] font-bold text-seller-secondary">
          Quản lý tồn kho SportPro Store
        </h1>

        <div className="flex flex-wrap items-center gap-2 text-xs font-seller-headline font-semibold">
          <span className="px-2.5 py-1 rounded bg-seller-surface border border-seller-outline-variant text-seller-on-surface tabular-nums">
            Tổng SP: {totalCount}
          </span>
          <span className="px-2.5 py-1 rounded bg-seller-primary-container text-seller-on-primary-container tabular-nums">
            Còn hàng: {inStockCount}
          </span>
          <span className="px-2.5 py-1 rounded bg-seller-warning-container text-seller-on-warning-container tabular-nums">
            Sắp hết hàng: {lowStockCount}
          </span>
          <span className="px-2.5 py-1 rounded bg-seller-error-container text-seller-on-error-container tabular-nums">
            Hết hàng: {outOfStockCount}
          </span>
        </div>
      </div>

      <div className="rounded-lg bg-seller-surface border border-seller-outline-variant overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-seller-surface-low border-b border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              <th className="p-3.5">SKU</th>
              <th className="p-3.5">Tên sản phẩm</th>
              <th className="p-3.5">Tồn kho</th>
              <th className="p-3.5">Đã bán</th>
              <th className="p-3.5">Tình trạng</th>
              <th className="p-3.5 text-right">Cập nhật nhanh</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-seller-outline-variant font-seller-body text-sm">
            {products.map((product) => {
              const status = getInventoryStatus(product.stock);
              return (
                <tr key={product.id}>
                  <td className="p-3.5 font-seller-mono text-[13px] text-seller-primary">
                    {product.sku}
                  </td>
                  <td className="p-3.5 font-seller-headline font-semibold text-sm text-seller-on-surface">
                    {product.name}
                  </td>
                  <td className="p-3.5 font-seller-headline font-semibold tabular-nums">
                    {product.stock}
                  </td>
                  <td className="p-3.5 tabular-nums">{product.sold}</td>
                  <td className="p-3.5">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs ${status.cls}`}
                    >
                      {status.label}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        onClick={() => onAdjustStock(product.id, -1)}
                        className="px-2.5 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdjustStock(product.id, 1)}
                        className="px-2.5 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdjustStock(product.id, 5)}
                        className="px-3 py-1 rounded bg-seller-primary hover:bg-seller-primary-hover text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
                      >
                        +5 Kho
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
