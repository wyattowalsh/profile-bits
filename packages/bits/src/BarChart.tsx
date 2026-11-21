import { useBitTheme } from "./Theme.js";

export type BarChartItem = {
  readonly label: string;
  readonly value: number;
};

export type BarChartProps = {
  readonly items: readonly BarChartItem[];
  readonly max?: number;
  readonly gap?: number;
};

function nonNegative(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, value);
}

function widthOf(value: number, peak: number): string {
  if (peak <= 0) {
    return "0%";
  }
  const ratio = Math.max(0, Math.min(1, value / peak));
  return `${ratio * 100}%`;
}

export function BarChart({ items, max, gap = 6 }: BarChartProps) {
  const theme = useBitTheme();
  const amounts = items.map((item) => nonNegative(item.value));
  const peak =
    typeof max === "number" && Number.isFinite(max) && max > 0
      ? max
      : amounts.reduce((highest, value) => Math.max(highest, value), 0);

  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        gap,
        width: "100%",
      }}
    >
      {items.map((item, index) => {
        const value = nonNegative(item.value);
        return (
          <div
            key={`${item.label}-${String(index)}`}
            tw="flex flex-row items-center"
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              width: "100%",
            }}
          >
            <span
              style={{
                color: theme.muted,
                fontFamily: theme.font,
                fontSize: 10,
                flexShrink: 0,
              }}
            >
              {item.label}
            </span>
            <div
              style={{
                flexGrow: 1,
                flexBasis: 0,
                height: 6,
                backgroundColor: theme.border,
                borderRadius: 3,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: widthOf(value, peak),
                  height: 6,
                  backgroundColor: theme.accent,
                }}
              />
            </div>
          </div>
        );
      })}
      {items.length === 0 ? (
        <span
          style={{
            color: theme.text,
            fontFamily: theme.font,
            fontSize: 10,
            fontWeight: 600,
          }}
        >
          0
        </span>
      ) : null}
    </div>
  );
}
