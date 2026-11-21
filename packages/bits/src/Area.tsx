import { useBitTheme } from "./Theme.js";

export type AreaProps = {
  readonly values: readonly number[];
  readonly height?: number;
  readonly label?: string;
};

function nonNegative(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, value);
}

export function Area({ values, height = 36, label }: AreaProps) {
  const theme = useBitTheme();
  const series = values.map(nonNegative);
  const peak = series.reduce((max, value) => Math.max(max, value), 0);
  const track = Math.max(1, height);
  const total = series.reduce((sum, value) => sum + value, 0);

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
          alignItems: "stretch",
          width: "100%",
          height: track,
        }}
      >
        {series.map((value, index) => {
          const empty = peak > 0 ? peak - value : 1;
          const fill = peak > 0 ? value : 0;
          return (
            <div
              key={`${String(value)}-${String(index)}`}
              tw="flex flex-col"
              style={{
                display: "flex",
                flexDirection: "column",
                flexGrow: 1,
                flexBasis: 0,
                height: track,
              }}
            >
              <div
                style={{
                  flexGrow: empty,
                  flexBasis: 0,
                  width: "100%",
                  backgroundColor: theme.border,
                }}
              />
              <div
                style={{
                  flexGrow: fill,
                  flexBasis: 0,
                  width: "100%",
                  backgroundColor: theme.accent,
                }}
              />
            </div>
          );
        })}
      </div>
      <span
        style={{
          color: theme.text,
          fontFamily: theme.font,
          fontSize: 10,
          fontWeight: 600,
        }}
      >
        {String(total)}
      </span>
    </div>
  );
}
