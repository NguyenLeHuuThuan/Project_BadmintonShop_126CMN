import { useState } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import { formatPrice } from "../../../utils/formatCurrency";

export default function SellerRevenueOverviewChart({ data = [] }) {
  const [chartType, setChartType] = useState("line");
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const width = 760;
  const height = 240;
  const padLeft = 56;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 38;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const maxRevenue = Math.max(2000000, ...data.map((d) => d.revenue || 0));
  const stepMax = Math.ceil(maxRevenue / 2000000) * 2000000;

  const points = data.map((item, idx) => {
    const x =
      data.length <= 1
        ? padLeft + plotWidth / 2
        : padLeft + (idx / (data.length - 1)) * plotWidth;
    const y =
      padTop + plotHeight - ((item.revenue || 0) / stepMax) * plotHeight;
    return { ...item, x, y };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPoints =
    points.length > 0
      ? `${points[0].x},${padTop + plotHeight} ${polylinePoints} ${
          points[points.length - 1].x
        },${padTop + plotHeight}`
      : "";

  const slotWidth = data.length > 0 ? plotWidth / data.length : plotWidth;
  const barWidth = Math.min(34, Math.max(16, slotWidth * 0.5));
  const gridTicks = [0.25, 0.5, 0.75, 1];
  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-seller-headline text-lg font-semibold text-seller-secondary">
            Biểu đồ doanh thu đã thanh toán theo thời gian
          </h2>
          <p className="font-seller-body text-xs text-seller-on-surface-variant">
            Tổng hợp theo giao dịch thanh toán thành công
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hovered && (
            <span className="px-2.5 py-1 rounded bg-seller-primary-container text-seller-on-primary-container font-seller-headline font-semibold text-xs tabular-nums">
              {hovered.label}: {formatPrice(hovered.revenue)} ({hovered.ordersCount} đơn)
            </span>
          )}

          <div className="inline-flex rounded border border-seller-outline-variant bg-seller-surface-low p-0.5">
            <button
              type="button"
              onClick={() => setChartType("line")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-seller-headline font-semibold text-xs transition-colors duration-150 ${
                chartType === "line"
                  ? "bg-seller-primary text-white"
                  : "text-seller-on-surface-variant hover:text-seller-on-surface"
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đường</span>
            </button>
            <button
              type="button"
              onClick={() => setChartType("bar")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-seller-headline font-semibold text-xs transition-colors duration-150 ${
                chartType === "bar"
                  ? "bg-seller-primary text-white"
                  : "text-seller-on-surface-variant hover:text-seller-on-surface"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cột</span>
            </button>
          </div>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="py-12 text-center font-seller-body text-sm text-seller-on-surface-variant">
          Không có dữ liệu doanh thu trong khoảng thời gian đã chọn.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full min-w-[480px] h-56 overflow-visible"
            role="img"
            aria-label="Biểu đồ doanh thu đã thanh toán theo thời gian"
          >
            <defs>
              <linearGradient
                id="sellerRevenuePageFill"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#087443" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#087443" stopOpacity="0" />
              </linearGradient>
            </defs>

            {gridTicks.map((ratio) => {
              const y = padTop + plotHeight - ratio * plotHeight;
              const millionVal = (stepMax * ratio) / 1000000;
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="#CBD5E1"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#475569"
                  >
                    {millionVal % 1 === 0
                      ? `${millionVal}tr`
                      : `${millionVal.toFixed(1)}tr`}
                  </text>
                </g>
              );
            })}

            <line
              x1={padLeft}
              y1={padTop + plotHeight}
              x2={width - padRight}
              y2={padTop + plotHeight}
              stroke="#CBD5E1"
            />

            {chartType === "line" ? (
              <>
                {areaPoints && (
                  <polygon
                    points={areaPoints}
                    fill="url(#sellerRevenuePageFill)"
                  />
                )}
                {polylinePoints && (
                  <polyline
                    fill="none"
                    stroke="#087443"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polylinePoints}
                  />
                )}
                {points.map((pt, idx) => {
                  const isActive = hoveredIdx === idx;
                  const isLast = idx === points.length - 1;
                  return (
                    <g
                      key={pt.date}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 6 : isLast ? 5 : 4}
                        fill={isActive || isLast ? "#172B4D" : "#087443"}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                      <text
                        x={pt.x}
                        y={height - 12}
                        textAnchor="middle"
                        fontSize="11"
                        fill={isActive || isLast ? "#172B4D" : "#475569"}
                        fontWeight={isActive || isLast ? "700" : "400"}
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}
              </>
            ) : (
              data.map((item, idx) => {
                const barHeight = Math.max(
                  4,
                  ((item.revenue || 0) / stepMax) * plotHeight
                );
                const x =
                  padLeft + idx * slotWidth + (slotWidth - barWidth) / 2;
                const y = padTop + plotHeight - barHeight;
                const isActive = hoveredIdx === idx;
                const isLast = idx === data.length - 1;
                return (
                  <g
                    key={item.date}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx="4"
                      fill={
                        isActive ? "#065F46" : isLast ? "#172B4D" : "#087443"
                      }
                    />
                    <text
                      x={x + barWidth / 2}
                      y={height - 12}
                      textAnchor="middle"
                      fontSize="11"
                      fill={isActive || isLast ? "#172B4D" : "#475569"}
                      fontWeight={isActive || isLast ? "700" : "400"}
                    >
                      {item.label}
                    </text>
                  </g>
                );
              })
            )}
          </svg>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-seller-outline-variant text-xs font-seller-body text-seller-on-surface-variant">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-seller-primary inline-block" />
          Doanh thu đã thanh toán (VNĐ)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-seller-secondary inline-block" />
          Mốc gần nhất / Đang chọn
        </span>
      </div>
    </div>
  );
}
