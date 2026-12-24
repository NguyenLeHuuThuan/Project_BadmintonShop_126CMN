import { useState } from "react";

export default function SellerRevenueChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const width = 460;
  const height = 196;
  const padLeft = 40;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 34;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const maxVal = Math.max(80, ...data.map((d) => d.revenueMillion || 0));
  const stepMax = Math.ceil(maxVal / 20) * 20;

  const points = data.map((item, idx) => {
    const x =
      data.length <= 1
        ? padLeft + plotWidth / 2
        : padLeft + (idx / (data.length - 1)) * plotWidth;
    const y =
      padTop + plotHeight - ((item.revenueMillion || 0) / stepMax) * plotHeight;
    return { ...item, x, y };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPoints =
    points.length > 0
      ? `${points[0].x},${padTop + plotHeight} ${polylinePoints} ${
          points[points.length - 1].x
        },${padTop + plotHeight}`
      : "";

  const gridTicks = [0.25, 0.5, 0.75, 1];
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="lg:col-span-7 rounded-lg bg-seller-surface border border-seller-outline-variant p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-seller-headline text-lg font-semibold text-seller-secondary">
            Doanh thu cửa hàng theo tháng (triệu VNĐ)
          </h2>
          <p className="font-seller-body text-xs text-seller-on-surface-variant">
            Di chuột vào từng điểm để xem doanh thu chi tiết
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hovered ? (
            <span className="px-2.5 py-1 rounded bg-seller-primary-container text-seller-on-primary-container font-seller-headline font-semibold text-xs tabular-nums">
              {hovered.month}: {hovered.revenueMillion.toFixed(1)} triệu VNĐ
            </span>
          ) : (
            <span className="font-seller-headline font-semibold text-xs text-seller-primary">
              Biểu đồ đường
            </span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 overflow-visible"
        role="img"
        aria-label="Biểu đồ đường doanh thu cửa hàng theo tháng"
      >
        <defs>
          <linearGradient id="sellerRevenueFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#087443" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#087443" stopOpacity="0" />
          </linearGradient>
        </defs>

        {gridTicks.map((ratio) => {
          const y = padTop + plotHeight - ratio * plotHeight;
          const labelVal = Math.round(stepMax * ratio);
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
                {labelVal}tr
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

        {areaPoints && (
          <polygon points={areaPoints} fill="url(#sellerRevenueFill)" />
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
          const isLast = idx === points.length - 1;
          const isActive = hoveredIdx === idx;
          return (
            <g
              key={pt.month}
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
                y={height - 10}
                textAnchor="middle"
                fontSize="11"
                fill={isActive || isLast ? "#172B4D" : "#475569"}
                fontWeight={isActive || isLast ? "700" : "400"}
              >
                {pt.month}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
