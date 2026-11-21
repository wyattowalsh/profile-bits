import { useBitTheme } from "./Theme.js";

export type HistogramBin = {
  readonly count: number;
  readonly label?: string;
};

export type HistogramProps = {
  readonly bins: readonly HistogramBin[];
  readonly height?: number;
  readonly gap?: number;
};

function nonNegative(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, value);
}

function binHeight(count: number, peak: number, track: number): number {
  if (count <= 0 || peak <= 0) {
    return 0;
  }
  return Math.max(1, Math.round((count / peak) * track));
}

function binCaption(bin: HistogramBin, count: number): string {
  if (bin.label !== undefined) {
    return bin.label;
  }
  return String(count);
}

export function Histogram({ bins, height = 32, gap = 4 }: HistogramProps) {
  const theme = useBitTheme();
  const counts = bins.map((bin) => nonNegative(bin.count));
  const peak = counts.reduce((max, count) => Math.max(max, count), 0);
  const track = Math.max(1, height);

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
      <div
        tw="flex flex-row"
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-end",
          width: "100%",
          height: track,
          gap,
        }}
      >
        {bins.map((bin, index) => {
          const count = nonNegative(bin.count);
          return (
            <div
              key={`bin-${String(count)}-${String(index)}`}
              tw="flex flex-col"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-end",
                flexGrow: 1,
                flexBasis: 0,
                height: track,
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: binHeight(count, peak, track),
                  backgroundColor: theme.accent,
                  borderRadius: 1,
                }}
              />
            </div>
          );
        })}
      </div>
      {bins.length === 0 ? (
        <span
          style={{
            color: theme.text,
            fontFamily: theme.font,
            fontSize: 10,
            fontWeight: 600,
          }}
        >
          0
        </span>
      ) : (
        <div
          tw="flex flex-row"
          style={{
            display: "flex",
            flexDirection: "row",
            width: "100%",
            gap,
          }}
        >
          {bins.map((bin, index) => {
            const count = nonNegative(bin.count);
            return (
              <span
                key={`caption-${String(index)}`}
                style={{
                  flexGrow: 1,
                  flexBasis: 0,
                  color: theme.muted,
                  fontFamily: theme.font,
                  fontSize: 10,
                }}
              >
                {binCaption(bin, count)}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
