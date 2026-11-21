import { useBitTheme } from "./Theme.js";

export type DotPlotProps = {
  readonly values: readonly number[];
  readonly height?: number;
  readonly label?: string;
};

const DOT = 6;

function finiteOrZero(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return value;
}

function buildMarkers(sorted: readonly number[], axis: string, point: string) {
  const dotStyle = {
    width: DOT,
    height: DOT,
    borderRadius: 999,
    backgroundColor: point,
    flexShrink: 0,
  };
  if (sorted.length === 0) {
    return [
      <div
        key="axis"
        style={{
          flexGrow: 1,
          flexBasis: 0,
          height: 1,
          backgroundColor: axis,
        }}
      />,
    ];
  }

  const min = sorted[0] ?? 0;
  const max = sorted[sorted.length - 1] ?? 0;
  if (max - min === 0) {
    return [
      <div
        key="lead"
        style={{
          flexGrow: 1,
          flexBasis: 0,
          height: 1,
          backgroundColor: axis,
        }}
      />,
      ...sorted.map((value, index) => (
        <div key={`${String(value)}-${String(index)}`} style={dotStyle} />
      )),
      <div
        key="tail"
        style={{
          flexGrow: 1,
          flexBasis: 0,
          height: 1,
          backgroundColor: axis,
        }}
      />,
    ];
  }

  return sorted.map((value, index) => {
    const previous = index === 0 ? min : (sorted[index - 1] ?? min);
    const grow = value - previous;
    return (
      <div
        key={`${String(value)}-${String(index)}`}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          flexGrow: grow,
          flexBasis: 0,
          height: DOT,
        }}
      >
        <div
          style={{
            flexGrow: 1,
            flexBasis: 0,
            height: 1,
            backgroundColor: axis,
          }}
        />
        <div style={dotStyle} />
      </div>
    );
  });
}

export function DotPlot({ values, height = 16, label }: DotPlotProps) {
  const theme = useBitTheme();
  const series = values.map(finiteOrZero);
  const sorted = [...series].sort((left, right) => left - right);
  const track = Math.max(DOT, height);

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
      {label !== undefined ? (
        <span
          style={{ color: theme.muted, fontFamily: theme.font, fontSize: 10 }}
        >
          {label}
        </span>
      ) : null}
      <div
        tw="flex flex-row"
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          width: "100%",
          height: track,
        }}
      >
        {buildMarkers(sorted, theme.border, theme.accent)}
      </div>
      <span
        style={{
          color: theme.text,
          fontFamily: theme.font,
          fontSize: 10,
          fontWeight: 600,
        }}
      >
        {String(series.length)}
      </span>
    </div>
  );
}
