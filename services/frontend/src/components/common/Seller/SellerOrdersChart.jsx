import { useState } from "react";

export default function SellerOrdersChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const width = 360;
  const height = 196;
  const padLeft = 28;
  const padRight = 16;
  const padTop = 24;
  const padBottom = 34;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const maxOrders = Math.max(30, ...data.map((d) => d.orders || 0));
  const stepMax = Math.ceil(maxOrders / 10) * 10;

  const slotWidth = data.length > 0 ? plotWidth / data.length : plotWidth;
  const barWidth = Math.min(28, Math.max(14, slotWidth * 0.56));
  const recentThreshold = Math.max(0, data.length - 3);

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="lg:col-span-5 rounded-lg bg-seller-surface border border-seller-outline-variant p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-seller-headline text-lg font-semibold text-seller-secondary">
            Số lượng đơn hàng theo tháng
          </h2>
          <p className="font-seller-body text-xs text-seller-on-surface-variant">
            Theo dõi tốc độ tăng trưởng đơn hàng của shop
          </p>
        </div>

        {hovered ? (
          <span className="px-2.5 py-1 rounded bg-seller-secondary-container text-seller-secondary font-seller-headline font-semibold text-xs tabular-nums">
            {hovered.month}: {hovered.orders} đơn
          </span>
        ) : (
          <span className="font-seller-headline font-semibold text-xs text-seller-secondary">
            Biểu đồ cột
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 overflow-visible"
        role="img"
        aria-label="Biểu đồ cột số lượng đơn hàng theo tháng"
      >
        {[0.5, 1].map((ratio) => {
          const y = padTop + plotHeight - ratio * plotHeight;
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
                x={padLeft - 6}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#475569"
              >
                {Math.round(stepMax * ratio)}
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

        {data.map((item, idx) => {
          const barHeight = Math.max(
            4,
            ((item.orders || 0) / stepMax) * plotHeight
          );
          const x = padLeft + idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = padTop + plotHeight - barHeight;
          const isRecent = idx >= recentThreshold;
          const isActive = hoveredIdx === idx;
          const isLast = idx === data.length - 1;

          return (
            <g
              key={item.month}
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
                  isActive ? "#065F46" : isRecent ? "#087443" : "#172B4D"
                }
              />
              {(isActive || isLast) && (
                <text
                  x={x + barWidth / 2}
                  y={y - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#172B4D"
                >
                  {item.orders}
                </text>
              )}
              <text
                x={x + barWidth / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize="11"
                fill={isActive || isLast ? "#172B4D" : "#475569"}
                fontWeight={isActive || isLast ? "700" : "400"}
              >
                {item.month}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
