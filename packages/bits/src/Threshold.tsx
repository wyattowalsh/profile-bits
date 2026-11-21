import { useBitTheme } from "./Theme.js";

export type ThresholdProps = {
  readonly value: number;
  readonly limit: number;
  readonly label?: string;
};

const THRESHOLD_TRACK = 6;

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function fillPercent(value: number, limit: number): number {
  const amount = finite(value);
  const cap = finite(limit);
  if (amount <= 0 || cap <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((amount / cap) * 100)));
}

export function Threshold({ value, limit, label }: ThresholdProps) {
  const theme = useBitTheme();
  const amount = finite(value);
  const cap = finite(limit);
  const pct = fillPercent(amount, cap);
  const caption = label !== undefined && label !== "" ? label : "";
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
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <div
          tw="flex flex-row items-center"
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          }}
        >
          {caption !== "" ? (
            <span
              tw="flex"
              style={{
                color: theme.muted,
                fontFamily: theme.font,
                fontSize: 10,
                fontWeight: 400,
              }}
            >
              {caption}
            </span>
          ) : null}
          <span
            tw="flex"
            style={{
              color: theme.text,
              fontFamily: theme.font,
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            {String(amount)}
          </span>
        </div>
        <span
          tw="flex"
          style={{
            color: theme.muted,
            fontFamily: theme.font,
            fontSize: 10,
            fontWeight: 600,
          }}
        >
          {String(cap)}
        </span>
      </div>
      <div
        tw="flex"
        style={{
          width: "100%",
          height: THRESHOLD_TRACK,
          backgroundColor: theme.border,
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <div
          tw="flex"
          style={{
            width: `${String(pct)}%`,
            height: THRESHOLD_TRACK,
            backgroundColor: theme.accent,
          }}
        />
      </div>
    </div>
  );
}
