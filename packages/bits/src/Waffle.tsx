import { useBitTheme } from "./Theme.js";

export const WAFFLE_COLUMNS = 10;
export const WAFFLE_CELLS = WAFFLE_COLUMNS * WAFFLE_COLUMNS;

export type WaffleProps = {
  readonly filled: number;
  readonly cellSize?: number;
  readonly gap?: number;
};

function filledCells(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(WAFFLE_CELLS, Math.round(value)));
}

export function Waffle({ filled, cellSize = 8, gap = 2 }: WaffleProps) {
  const theme = useBitTheme();
  const onCount = filledCells(filled);
  const size = Math.max(1, cellSize);
  const cells = Array.from(
    { length: WAFFLE_CELLS },
    (_, index) => index < onCount,
  );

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
      <div
        tw="w-full"
        style={{
          display: "grid",
          width: "100%",
          gridTemplateColumns: `repeat(${WAFFLE_COLUMNS}, 1fr)`,
          gap,
        }}
      >
        {cells.map((on, index) => (
          <div
            key={`cell-${String(index)}`}
            style={{
              width: size,
              height: size,
              backgroundColor: on ? theme.accent : theme.border,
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
        {String(onCount)}
      </span>
    </div>
  );
}
