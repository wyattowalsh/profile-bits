import { useBitTheme } from "./Theme.js";

export type RadarAxis = {
  readonly label: string;
  readonly value: number;
};

export type RadarProps = {
  readonly axes: readonly RadarAxis[];
  readonly gap?: number;
};

const RADAR_TRACK_HEIGHT = 6;

function percent(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function Radar({ axes, gap = 6 }: RadarProps) {
  const theme = useBitTheme();
  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        gap,
        width: "100%",
      }}
    >
      {axes.map((axis, index) => {
        const pct = percent(axis.value);
        return (
          <div
            key={`${axis.label}:${String(index)}`}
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
                justifyContent: "space-between",
                width: "100%",
              }}
            >
              <span
                tw="flex"
                style={{
                  color: theme.text,
                  fontFamily: theme.font,
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                {axis.label}
              </span>
              <span
                tw="flex"
                style={{
                  color: theme.muted,
                  fontFamily: theme.font,
                  fontSize: 12,
                  fontWeight: 400,
                }}
              >
                {`${String(pct)}%`}
              </span>
            </div>
            <div
              tw="flex"
              style={{
                width: "100%",
                height: RADAR_TRACK_HEIGHT,
                backgroundColor: theme.border,
                borderRadius: 3,
                overflow: "hidden",
              }}
            >
              <div
                tw="flex"
                style={{
                  width: `${String(pct)}%`,
                  height: RADAR_TRACK_HEIGHT,
                  backgroundColor: theme.accent,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
