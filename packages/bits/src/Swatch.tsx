import { useBitTheme } from "./Theme.js";

export type SwatchProps = {
  readonly color?: string;
  readonly size?: number;
};

const SWATCH_SIZE = 12;
const SWATCH_RADIUS = 2;
const SWATCH_MARK = "\u25A0";

function swatchFill(color: string, accent: string): string {
  if (color === "") {
    return accent;
  }
  return color;
}

function swatchSize(size: number): number {
  if (!Number.isFinite(size) || size < 1) {
    return SWATCH_SIZE;
  }
  return Math.floor(size);
}

export function Swatch({ color = "", size = SWATCH_SIZE }: SwatchProps) {
  const theme = useBitTheme();
  const fill = swatchFill(color, theme.accent);
  const edge = swatchSize(size);
  return (
    <div
      tw="flex"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: edge,
        height: edge,
        borderRadius: SWATCH_RADIUS,
        backgroundColor: fill,
        color: fill,
        fontFamily: theme.font,
        fontSize: edge,
        lineHeight: 1,
      }}
    >
      {SWATCH_MARK}
    </div>
  );
}
