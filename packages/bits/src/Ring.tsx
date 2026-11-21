import { useBitTheme } from "./Theme.js";

export type RingProps = {
  readonly value: number;
  readonly size?: number;
};

function percentNumber(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, value));
}

function percentText(value: number): string {
  return `${String(Math.round(percentNumber(value)))}%`;
}

export function Ring({ value, size = 48 }: RingProps) {
  const theme = useBitTheme();
  const box = Math.max(16, size);

  return (
    <div
      tw="flex"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxSizing: "border-box",
        width: box,
        height: box,
        borderRadius: 999,
        borderWidth: 4,
        borderColor: theme.accent,
        backgroundColor: theme.card,
      }}
    >
      <span
        style={{
          color: theme.text,
          fontFamily: theme.font,
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        {percentText(value)}
      </span>
    </div>
  );
}
