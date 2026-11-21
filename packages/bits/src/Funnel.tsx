import { useBitTheme } from "./Theme.js";

export type FunnelStage = {
  readonly label: string;
  readonly value: number;
};

export type FunnelProps = {
  readonly stages: readonly FunnelStage[];
  readonly gap?: number;
};

const FUNNEL_BAR_HEIGHT = 8;

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function peakOf(stages: readonly FunnelStage[]): number {
  let peak = 0;
  for (const stage of stages) {
    const value = finite(stage.value);
    if (value > peak) {
      peak = value;
    }
  }
  return peak;
}

function stagePercent(value: number, peak: number): number {
  const amount = finite(value);
  if (amount <= 0 || peak <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((amount / peak) * 100)));
}

export function Funnel({ stages, gap = 6 }: FunnelProps) {
  const theme = useBitTheme();
  const peak = peakOf(stages);
  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap,
        width: "100%",
      }}
    >
      {stages.map((stage, index) => {
        const width = stagePercent(stage.value, peak);
        return (
          <div
            key={`${stage.label}:${String(index)}`}
            tw="flex flex-col items-center"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 2,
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
              <span
                tw="flex"
                style={{
                  color: theme.text,
                  fontFamily: theme.font,
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                {stage.label}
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
                {String(finite(stage.value))}
              </span>
            </div>
            <div
              tw="flex"
              style={{
                width: `${String(width)}%`,
                height: FUNNEL_BAR_HEIGHT,
                backgroundColor: theme.accent,
                borderRadius: 3,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
