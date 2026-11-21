import { useBitTheme } from "./Theme.js";

export type AxisProps = {
  readonly ticks: readonly string[];
  readonly gap?: number;
};

const AXIS_GAP = 8;

export function Axis({ ticks, gap = AXIS_GAP }: AxisProps) {
  const theme = useBitTheme();
  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        width: "100%",
      }}
    >
      <div
        tw="flex"
        style={{
          width: "100%",
          height: 1,
          backgroundColor: theme.border,
        }}
      />
      <div
        tw="flex flex-row"
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          gap,
          width: "100%",
        }}
      >
        {ticks.map((tick, index) => (
          <span
            key={`${tick}:${String(index)}`}
            tw="flex"
            style={{
              color: theme.muted,
              fontFamily: theme.font,
              fontSize: 10,
              fontWeight: 400,
            }}
          >
            {tick}
          </span>
        ))}
      </div>
    </div>
  );
}
