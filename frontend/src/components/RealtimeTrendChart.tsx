import { useMemo, type CSSProperties } from "react";

interface TrendSeries {
  key: string;
  label: string;
  color: string;
  data: number[];
  rawData?: number[];
}

interface RealtimeTrendChartProps {
  title: string;
  subtitle: string;
  months: string[];
  series: TrendSeries[];
  yMax?: number;
  liveLabel?: string;
}

interface Point {
  x: number;
  y: number;
  value: number;
  rawValue: number;
  month: string;
}

const CHART_WIDTH = 920;
const CHART_HEIGHT = 360;
const CHART_MARGIN = { top: 26, right: 22, bottom: 58, left: 56 };

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

const pathFromPoints = (points: Point[]): string => {
  if (!points.length) return "";
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(" ");
};

const formatValue = (value: number): string => {
  if (!Number.isFinite(value)) return "0";
  if (Math.abs(value % 1) < Number.EPSILON) return String(value);
  return value.toFixed(2);
};

export function RealtimeTrendChart({
  title,
  subtitle,
  months,
  series,
  yMax = 20,
  liveLabel = "Live • refreshes every 20 sec",
}: RealtimeTrendChartProps) {
  const normalizedMonths = months.length ? months : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const pointsBySeries = useMemo(() => {
    const innerWidth = CHART_WIDTH - CHART_MARGIN.left - CHART_MARGIN.right;
    const innerHeight = CHART_HEIGHT - CHART_MARGIN.top - CHART_MARGIN.bottom;
    const xStep = normalizedMonths.length > 1 ? innerWidth / (normalizedMonths.length - 1) : innerWidth;

    return series.map((entry) => {
      const values = normalizedMonths.map((_, index) => Number(entry.data[index] ?? 0));
      const rawValues = normalizedMonths.map((_, index) => Number(entry.rawData?.[index] ?? values[index] ?? 0));

      return values.map((rawValue, index) => {
        const value = clamp(rawValue, 0, yMax);
        const x = CHART_MARGIN.left + xStep * index;
        const ratio = yMax <= 0 ? 0 : value / yMax;
        const y = CHART_MARGIN.top + innerHeight - ratio * innerHeight;
        return {
          x,
          y,
          value,
          rawValue: rawValues[index],
          month: normalizedMonths[index],
        };
      });
    });
  }, [normalizedMonths, series, yMax]);

  const yTicks = useMemo(() => Array.from({ length: yMax }, (_, index) => index + 1), [yMax]);

  return (
    <section className="panel chart-shell p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-semibold text-[#f4ebdc] sm:text-xl">{title}</h2>
          <p className="mt-1 text-xs text-[#f2dcc6] sm:text-sm">{subtitle}</p>
        </div>
        <span className="realtime-badge">{liveLabel}</span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#d46b1f]/35 bg-[#262626]/70 p-2 sm:p-3">
        <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} className="min-w-[760px]">
          <defs>
            <linearGradient id="chartGridFade" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.02)" />
            </linearGradient>
          </defs>

          <rect
            x={CHART_MARGIN.left}
            y={CHART_MARGIN.top}
            width={CHART_WIDTH - CHART_MARGIN.left - CHART_MARGIN.right}
            height={CHART_HEIGHT - CHART_MARGIN.top - CHART_MARGIN.bottom}
            rx={10}
            fill="rgba(19,19,19,0.86)"
            stroke="rgba(212,107,31,0.22)"
            strokeWidth={1}
          />

          {yTicks.map((tick) => {
            const ratio = tick / yMax;
            const y =
              CHART_MARGIN.top +
              (CHART_HEIGHT - CHART_MARGIN.top - CHART_MARGIN.bottom) -
              ratio * (CHART_HEIGHT - CHART_MARGIN.top - CHART_MARGIN.bottom);
            const major = tick % 5 === 0;
            return (
              <g key={tick}>
                <line
                  x1={CHART_MARGIN.left}
                  y1={y}
                  x2={CHART_WIDTH - CHART_MARGIN.right}
                  y2={y}
                  stroke="url(#chartGridFade)"
                  strokeWidth={major ? 1.05 : 0.7}
                  opacity={major ? 0.34 : 0.16}
                />
                <text x={CHART_MARGIN.left - 10} y={y + 3} textAnchor="end" fontSize="9.5" fill="#d7c7b5">
                  {tick}
                </text>
              </g>
            );
          })}

          {normalizedMonths.map((month, index) => {
            const x =
              CHART_MARGIN.left +
              ((CHART_WIDTH - CHART_MARGIN.left - CHART_MARGIN.right) / Math.max(normalizedMonths.length - 1, 1)) * index;
            return (
              <text
                key={month}
                x={x}
                y={CHART_HEIGHT - 16}
                textAnchor="middle"
                fontSize="10"
                fill="#f1d9c2"
                letterSpacing="0.4"
              >
                {month}
              </text>
            );
          })}

          {pointsBySeries.map((points, seriesIndex) => {
            const entry = series[seriesIndex];
            const lineStyle = {
              stroke: entry.color,
              animationDelay: `${seriesIndex * 180}ms`,
            } as CSSProperties;

            return (
              <g key={entry.key}>
                <path d={pathFromPoints(points)} pathLength={100} className="dashboard-line" style={lineStyle} />
                {points.map((point, pointIndex) => (
                  <circle
                    key={`${entry.key}-${point.month}-${pointIndex}`}
                    cx={point.x}
                    cy={point.y}
                    r={3.7}
                    className="dashboard-point"
                    style={
                      {
                        fill: entry.color,
                        animationDelay: `${640 + seriesIndex * 180 + pointIndex * 36}ms`,
                      } as CSSProperties
                    }
                  >
                    <title>{`${entry.label} • ${point.month}: ${formatValue(point.rawValue)}`}</title>
                  </circle>
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#f2dcc6]">
        {series.map((entry) => (
          <div key={`${entry.key}-legend`} className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
            <span>{entry.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
