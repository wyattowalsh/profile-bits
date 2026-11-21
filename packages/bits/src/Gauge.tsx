import { useBitTheme } from "./Theme.js";

export type GaugeProps = {
  readonly value: number;
  readonly label?: string;
  readonly size?: number;
};

const GAUGE_BORDER = 6;

function percentNumber(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, value));
}

function percentText(value: number): string {
  return `${String(Math.round(percentNumber(value)))}%`;
}

export function Gauge({ value, label, size = 64 }: GaugeProps) {
  const theme = useBitTheme();
  const boxWidth = Math.max(16, size);
  const boxHeight = Math.round(boxWidth / 2);
  const capRadius = boxWidth / 2;

  return (
    <div
      tw="flex flex-col"
      style={{ display: "flex", flexDirection: "column", gap: 2 }}
    >
      {label !== undefined ? (
        <span
          style={{ color: theme.muted, fontFamily: theme.font, fontSize: 10 }}
        >
          {label}
        </span>
      ) : null}
      <div
        tw="flex"
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          boxSizing: "border-box",
          width: boxWidth,
          height: boxHeight,
          borderTopWidth: GAUGE_BORDER,
          borderLeftWidth: GAUGE_BORDER,
          borderRightWidth: GAUGE_BORDER,
          borderBottomWidth: 0,
          borderTopColor: theme.accent,
          borderLeftColor: theme.border,
          borderRightColor: theme.border,
          borderTopLeftRadius: capRadius,
          borderTopRightRadius: capRadius,
          borderBottomLeftRadius: 0,
          borderBottomRightRadius: 0,
          backgroundColor: theme.card,
        }}
      >
        <span
          style={{
            color: theme.text,
            fontFamily: theme.font,
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          {percentText(value)}
        </span>
      </div>
    </div>
  );
}
