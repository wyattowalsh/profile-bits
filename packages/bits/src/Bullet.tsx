import { useBitTheme } from "./Theme.js";

export type BulletProps = {
  readonly value: number;
  readonly target: number;
  readonly max?: number;
  readonly label?: string;
};

type BarSegment = {
  readonly kind: "bar";
  readonly key: string;
  readonly grow: number;
  readonly color: string;
};

type MarkSegment = {
  readonly kind: "mark";
  readonly key: string;
  readonly color: string;
};

type Segment = BarSegment | MarkSegment;

function nonNegative(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, value);
}

function percentOf(value: number, scale: number): number {
  if (scale <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, (value / scale) * 100));
}

function bulletSegments(
  valuePct: number,
  targetPct: number,
  fill: string,
  track: string,
  mark: string,
): readonly Segment[] {
  const before = Math.min(valuePct, targetPct);
  const between = Math.abs(targetPct - valuePct);
  const after = Math.max(0, 100 - before - between);
  if (valuePct <= targetPct) {
    return [
      { kind: "bar", key: "fill", grow: before, color: fill },
      { kind: "bar", key: "gap", grow: between, color: track },
      { kind: "mark", key: "mark", color: mark },
      { kind: "bar", key: "rest", grow: after, color: track },
    ];
  }
  return [
    { kind: "bar", key: "fill", grow: before, color: fill },
    { kind: "mark", key: "mark", color: mark },
    { kind: "bar", key: "over", grow: between, color: fill },
    { kind: "bar", key: "rest", grow: after, color: track },
  ];
}

function segmentStyle(segment: Segment) {
  switch (segment.kind) {
    case "bar":
      return {
        flexGrow: segment.grow,
        flexBasis: 0,
        flexShrink: 1,
        height: 6,
        backgroundColor: segment.color,
      };
    case "mark":
      return {
        width: 2,
        height: 12,
        flexGrow: 0,
        flexShrink: 0,
        backgroundColor: segment.color,
      };
    default: {
      const unexpected: never = segment;
      return unexpected;
    }
  }
}

export function Bullet({ value, target, max, label }: BulletProps) {
  const theme = useBitTheme();
  const amount = nonNegative(value);
  const mark = nonNegative(target);
  const scale =
    typeof max === "number" && Number.isFinite(max) && max > 0
      ? max
      : Math.max(amount, mark, 1);
  const segments = bulletSegments(
    percentOf(amount, scale),
    percentOf(mark, scale),
    theme.accent,
    theme.border,
    theme.text,
  );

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
          height: 12,
        }}
      >
        {segments.map((segment) => (
          <div key={segment.key} style={segmentStyle(segment)} />
        ))}
      </div>
      <span
        style={{
          color: theme.text,
          fontFamily: theme.font,
          fontSize: 10,
          fontWeight: 600,
        }}
      >
        {`${String(amount)}/${String(mark)}`}
      </span>
    </div>
  );
}
