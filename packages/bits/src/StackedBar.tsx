import { useBitTheme } from "./Theme.js";

export type StackedBarPart = {
  readonly value: number;
  readonly label?: string;
};

export type StackedBarProps = {
  readonly parts: readonly StackedBarPart[];
  readonly height?: number;
};

function nonNegative(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, value);
}

export function StackedBar({ parts, height = 8 }: StackedBarProps) {
  const theme = useBitTheme();
  const barHeight = Math.max(1, height);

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
        tw="flex flex-row"
        style={{
          display: "flex",
          flexDirection: "row",
          width: "100%",
          height: barHeight,
          gap: 1,
          backgroundColor: theme.border,
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        {parts.map((part, index) => {
          const value = nonNegative(part.value);
          const fill = index % 2 === 0 ? theme.accent : theme.muted;
          return (
            <div
              key={`part-${String(value)}-${String(index)}`}
              style={{
                flexGrow: value,
                flexBasis: 0,
                height: barHeight,
                backgroundColor: fill,
              }}
            />
          );
        })}
      </div>
      {parts.length === 0 ? (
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
      ) : (
        <div
          tw="flex flex-row"
          style={{ display: "flex", flexDirection: "row", width: "100%" }}
        >
          {parts.map((part, index) => {
            const value = nonNegative(part.value);
            const caption =
              part.label !== undefined ? part.label : String(value);
            return (
              <span
                key={`label-${caption}-${String(index)}`}
                style={{
                  flexGrow: value,
                  flexBasis: 0,
                  color: theme.muted,
                  fontFamily: theme.font,
                  fontSize: 10,
                }}
              >
                {caption}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
