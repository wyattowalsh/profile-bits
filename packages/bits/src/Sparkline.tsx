import { useBitTheme } from "./Theme.js";

export type SparklineProps = {
  readonly values: readonly number[];
  readonly height?: number;
  readonly gap?: number;
  readonly barWidth?: number;
  readonly label?: string;
};

const BAR_WIDTH = 4;

function nonNegative(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, value);
}

function barHeight(value: number, peak: number, track: number): number {
  if (value <= 0 || peak <= 0) {
    return 0;
  }
  return Math.max(1, Math.round((value / peak) * track));
}

export function Sparkline({
  values,
  height = 28,
  gap = 2,
  barWidth = BAR_WIDTH,
  label,
}: SparklineProps) {
  const theme = useBitTheme();
  const series = values.map(nonNegative);
  const peak = series.reduce((max, value) => Math.max(max, value), 0);
  const track = Math.max(1, height);
  const width = Number.isFinite(barWidth) ? Math.max(1, barWidth) : BAR_WIDTH;
  const latest = series.length > 0 ? (series[series.length - 1] ?? 0) : 0;

  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        width: "100%",
      }}
    >
      {label !== undefined ? (
        <span
          style={{ color: theme.muted, fontFamily: theme.font, fontSize: 10 }}
        >
          {label}
        </span>
      ) : null}
      <div
        tw="flex flex-row"
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-end",
          width: "100%",
          height: track,
          gap,
        }}
      >
        {series.map((value, index) => (
          <div
            key={`${String(value)}-${String(index)}`}
            style={{
              width,
              height: barHeight(value, peak, track),
              backgroundColor: theme.accent,
              borderRadius: 1,
            }}
          />
        ))}
      </div>
      <span
        style={{
          color: theme.text,
          fontFamily: theme.font,
          fontSize: 10,
          fontWeight: 600,
        }}
      >
        {String(latest)}
      </span>
    </div>
  );
}
