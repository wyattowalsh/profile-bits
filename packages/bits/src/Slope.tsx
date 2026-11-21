import { useBitTheme } from "./Theme.js";

export type SlopeEnd = {
  readonly label: string;
  readonly value: number;
};

export type SlopeProps = {
  readonly from: SlopeEnd;
  readonly to: SlopeEnd;
};

const SLOPE_LINK_HEIGHT = 4;

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function SlopeColumn({ label, value }: SlopeEnd) {
  const theme = useBitTheme();
  return (
    <div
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
        {label}
      </span>
      <span
        tw="flex"
        style={{
          color: theme.text,
          fontFamily: theme.font,
          fontSize: 16,
          fontWeight: 700,
        }}
      >
        {String(finite(value))}
      </span>
    </div>
  );
}

export function Slope({ from, to }: SlopeProps) {
  const theme = useBitTheme();
  const rising = finite(to.value) >= finite(from.value);
  const link = rising ? theme.accent : theme.muted;
  return (
    <div
      tw="w-full"
      style={{
        display: "grid",
        width: "100%",
        gridTemplateColumns: "auto 1fr auto",
        alignItems: "center",
        gap: 8,
      }}
    >
      <SlopeColumn label={from.label} value={from.value} />
      <div
        tw="flex"
        style={{
          height: SLOPE_LINK_HEIGHT,
          width: "100%",
          backgroundColor: link,
          borderRadius: 2,
        }}
      />
      <SlopeColumn label={to.label} value={to.value} />
    </div>
  );
}
