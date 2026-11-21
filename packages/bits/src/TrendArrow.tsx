import type { ThemePalette } from "@profile-bits/themes";
import { useBitTheme } from "./Theme.js";

export type TrendArrowProps = {
  readonly sign: number;
};

const TREND_UP = "\u2191";
const TREND_DOWN = "\u2193";
const TREND_FLAT = "\u2192";

function trendGlyph(sign: number): string {
  if (!Number.isFinite(sign) || sign === 0) {
    return TREND_FLAT;
  }
  if (sign > 0) {
    return TREND_UP;
  }
  return TREND_DOWN;
}

function trendInk(sign: number, theme: ThemePalette): string {
  if (!Number.isFinite(sign) || sign === 0) {
    return theme.muted;
  }
  if (sign > 0) {
    return theme.accent;
  }
  return theme.text;
}

export function TrendArrow({ sign }: TrendArrowProps) {
  const theme = useBitTheme();
  return (
    <span
      tw="flex"
      style={{
        color: trendInk(sign, theme),
        fontFamily: theme.font,
        fontSize: 14,
        fontWeight: 700,
        lineHeight: 1,
      }}
    >
      {trendGlyph(sign)}
    </span>
  );
}
