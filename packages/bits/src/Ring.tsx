import type { ReactNode } from "react";
import { useBitTheme } from "./Theme.js";

export type RingProps = {
  readonly value: ReactNode;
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

export function Ring({ value, size }: RingProps) {
  const theme = useBitTheme();
  const percent = typeof value === "number";
  const defaultSize = percent ? 48 : 40;
  const box = Math.max(
    16,
    size !== undefined && Number.isFinite(size) ? size : defaultSize,
  );

  return (
    <div
      tw="flex"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: box,
        height: box,
        borderColor: theme.accent,
        ...(percent
          ? {
              boxSizing: "border-box" as const,
              borderRadius: 999,
              borderWidth: 4,
              backgroundColor: theme.card,
            }
          : {
              borderRadius: box / 2,
              borderWidth: 2,
              color: theme.text,
              fontFamily: theme.font,
              fontSize: Math.min(14, Math.floor(box / 3)),
              fontWeight: 700,
            }),
      }}
    >
      {percent ? (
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
      ) : (
        value
      )}
    </div>
  );
}
