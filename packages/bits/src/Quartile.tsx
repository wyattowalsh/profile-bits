import { useBitTheme } from "./Theme.js";

export type QuartileProps = {
  readonly min: number;
  readonly q1: number;
  readonly median: number;
  readonly q3: number;
  readonly max: number;
};

const QUARTILE_TRACK = 8;
const QUARTILE_WHISKER = 2;

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function segments(
  min: number,
  q1: number,
  q3: number,
  max: number,
): { readonly left: number; readonly box: number; readonly right: number } {
  const span = finite(max) - finite(min);
  if (span <= 0) {
    return { left: 0, box: 100, right: 0 };
  }
  const left = Math.max(
    0,
    Math.min(100, Math.round(((finite(q1) - finite(min)) / span) * 100)),
  );
  const rightRoom = 100 - left;
  const right = Math.max(
    0,
    Math.min(rightRoom, Math.round(((finite(max) - finite(q3)) / span) * 100)),
  );
  return { left, box: Math.max(0, 100 - left - right), right };
}

export function Quartile({ min, q1, median, q3, max }: QuartileProps) {
  const theme = useBitTheme();
  const parts = segments(min, q1, q3, max);
  const entries = [
    { role: "min", value: min },
    { role: "q1", value: q1 },
    { role: "median", value: median },
    { role: "q3", value: q3 },
    { role: "max", value: max },
  ] as const;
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
        tw="flex flex-row items-center"
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          width: "100%",
          height: QUARTILE_TRACK,
        }}
      >
        <div
          tw="flex"
          style={{
            width: `${String(parts.left)}%`,
            height: QUARTILE_WHISKER,
            backgroundColor: theme.border,
          }}
        />
        <div
          tw="flex"
          style={{
            width: `${String(parts.box)}%`,
            height: QUARTILE_TRACK,
            backgroundColor: theme.accent,
            borderRadius: 2,
          }}
        />
        <div
          tw="flex"
          style={{
            width: `${String(parts.right)}%`,
            height: QUARTILE_WHISKER,
            backgroundColor: theme.border,
          }}
        />
      </div>
      <div
        tw="flex flex-row"
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        {entries.map((entry) => {
          const ink = entry.role === "median" ? theme.accent : theme.text;
          return (
            <div
              key={entry.role}
              tw="flex flex-col items-center"
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 2,
              }}
            >
              <span
                tw="flex"
                style={{
                  color: theme.muted,
                  fontFamily: theme.font,
                  fontSize: 10,
                  fontWeight: 400,
                }}
              >
                {entry.role}
              </span>
              <span
                tw="flex"
                style={{
                  color: ink,
                  fontFamily: theme.font,
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {String(finite(entry.value))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
