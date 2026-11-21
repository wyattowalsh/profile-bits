import type { ThemePalette } from "@profile-bits/themes";
import { segmentFill } from "./mix.js";
import { useBitTheme } from "./Theme.js";

const SWATCH = 8;
const SWATCH_RADIUS = 2;

type LegendEntryProps = {
  readonly color: string;
  readonly label: string;
};

export type LegendItem = {
  readonly label: string;
};

export type LegendProps =
  | LegendEntryProps
  | {
      readonly items: readonly LegendItem[];
    };

export function Legend(props: LegendProps) {
  const theme = useBitTheme();
  if ("items" in props) {
    return (
      <div
        tw="flex flex-row"
        style={{ display: "flex", flexDirection: "row", gap: 8, width: "100%" }}
      >
        {props.items.map((item, index) => (
          <LegendEntry
            // biome-ignore lint/suspicious/noArrayIndexKey: Swatches follow item order and labels can repeat.
            key={`${item.label}:${index}`}
            label={item.label}
            color={segmentFill(
              index,
              props.items.length,
              theme.accent,
              theme.muted,
            )}
            theme={theme}
          />
        ))}
      </div>
    );
  }
  return <LegendEntry {...props} theme={theme} />;
}

function LegendEntry({
  color,
  label,
  theme,
}: LegendEntryProps & { theme: ThemePalette }) {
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
