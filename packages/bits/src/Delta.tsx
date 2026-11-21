import { useBitTheme } from "./Theme.js";

export type DeltaProps = {
  readonly value: number;
};

const DELTA_UP = "\u25B2";
const DELTA_DOWN = "\u25BC";
const DELTA_FLAT = "\u2013";
const MINUS = "\u2212";

type DeltaTone = "up" | "down" | "flat";

/** Format a signed number rounded to one decimal place. */
export function formatDelta(value: number): string {
  if (!Number.isFinite(value) || value === 0) {
    return "0";
  }
  const magnitude = Math.abs(value);
  const rounded = Number.isInteger(magnitude)
    ? magnitude
    : Math.round(magnitude * 10) / 10;
  return `${value > 0 ? "+" : MINUS}${rounded}`;
}

function deltaParts(value: number): {
  readonly mark: string;
  readonly text: string;
  readonly tone: DeltaTone;
} {
  if (!Number.isFinite(value) || value === 0) {
    return { mark: DELTA_FLAT, text: "0", tone: "flat" };
  }
  if (value > 0) {
    return { mark: DELTA_UP, text: `+${String(value)}`, tone: "up" };
  }
  return { mark: DELTA_DOWN, text: String(value), tone: "down" };
}

function deltaColor(
  tone: DeltaTone,
  accent: string,
  muted: string,
  text: string,
): string {
  if (tone === "up") {
    return accent;
  }
  if (tone === "down") {
    return muted;
  }
  return text;
}

export function Delta({ value }: DeltaProps) {
  const theme = useBitTheme();
  const parts = deltaParts(value);
  const color = deltaColor(parts.tone, theme.accent, theme.muted, theme.text);
  return (
    <div
      tw="flex flex-row items-center"
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
      }}
    >
      <span
        tw="flex"
        style={{
          color,
          fontFamily: theme.font,
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        {parts.mark}
      </span>
      <span
        tw="flex"
        style={{
          color,
          fontFamily: theme.font,
          fontSize: 14,
          fontWeight: 700,
        }}
      >
        {parts.text}
      </span>
    </div>
  );
}
