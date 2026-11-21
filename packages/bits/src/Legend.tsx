import { useBitTheme } from "./Theme.js";

const SWATCH = 8;
const SWATCH_RADIUS = 2;

export type LegendProps = {
  readonly color: string;
  readonly label: string;
};

export function Legend({ color, label }: LegendProps) {
  const theme = useBitTheme();
  const fill = color.trim() === "" ? theme.accent : color;
  return (
    <div
      tw="flex flex-row items-center"
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
      }}
    >
      <div
        style={{
          width: SWATCH,
          height: SWATCH,
          borderRadius: SWATCH_RADIUS,
          backgroundColor: fill,
        }}
      />
      <span
        style={{
          color: theme.text,
          fontFamily: theme.font,
          fontSize: 12,
          fontWeight: 400,
        }}
      >
        {label}
      </span>
    </div>
  );
}
