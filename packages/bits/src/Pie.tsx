import { parseHex, type ThemePalette } from "@profile-bits/themes";
import { Legend } from "./Legend.js";
import { useBitTheme } from "./Theme.js";

export type PiePart = {
  readonly label: string;
  readonly value: number;
};

export type PieProps = {
  readonly parts: readonly PiePart[];
};

function mixHex(from: string, to: string, t: number): string {
  const start = parseHex(from);
  const end = parseHex(to);
  const u = Math.max(0, Math.min(1, t));
  const mix = (left: number, right: number) =>
    Math.round(left + (right - left) * u);
  const byte = (value: number) => value.toString(16).padStart(2, "0");
  return `#${byte(mix(start.r, end.r))}${byte(mix(start.g, end.g))}${byte(mix(start.b, end.b))}`;
}

export function piePartColor(
  theme: Pick<ThemePalette, "accent" | "text">,
  index: number,
  count: number,
): string {
  if (count <= 1) {
    return theme.accent;
  }
  const last = Math.max(1, count - 1);
  const slot = Math.max(0, index);
  return mixHex(theme.accent, theme.text, slot / last);
}

function positive(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return value;
}

function shareWidth(value: number, total: number): string {
  const pct = Math.round((value * 100000) / total) / 1000;
  return `${String(pct)}%`;
}

function partLabel(part: PiePart): string {
  if (part.label.trim() !== "") {
    return part.label;
  }
  return String(positive(part.value));
}

/** Horizontal stacked bar plus a legend list. */
export function Pie({ parts }: PieProps) {
  const theme = useBitTheme();
  const amounts = parts.map((part) => positive(part.value));
  const total = amounts.reduce((sum, amount) => sum + amount, 0);

  if (parts.length === 0) {
    return (
      <span
        style={{
          color: theme.muted,
          fontFamily: theme.font,
          fontSize: 12,
          fontWeight: 400,
        }}
      >
        0
      </span>
    );
  }

  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          width: "100%",
          height: 8,
          backgroundColor: theme.border,
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        {parts.map((part, index) => {
          const amount = amounts[index] ?? 0;
          if (total <= 0 || amount <= 0) {
            return null;
          }
          return (
            <div
              key={`${partLabel(part)}:${String(index)}`}
              style={{
                width: shareWidth(amount, total),
                height: 8,
                flexGrow: 0,
                flexShrink: 0,
                backgroundColor: piePartColor(theme, index, parts.length),
              }}
            />
          );
        })}
      </div>
      <div
        tw="flex flex-col"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 4,
          width: "100%",
        }}
      >
        {parts.map((part, index) => (
          <Legend
            key={`${partLabel(part)}:${String(index)}`}
            color={piePartColor(theme, index, parts.length)}
            label={partLabel(part)}
          />
        ))}
      </div>
    </div>
  );
}
