import type { ReactNode } from "react";
import { useBitTheme } from "./Theme.js";

export type EyebrowProps = {
  readonly text?: string;
  readonly children?: ReactNode;
};

function overline(text: string): string {
  return text.replace(/[\r\n]+/g, " ").toUpperCase();
}

export function Eyebrow({ text, children }: EyebrowProps) {
  const theme = useBitTheme();
  return (
    <span
      tw="flex"
      style={{
        color: theme.muted,
        fontFamily: theme.font,
        fontSize: 10,
        fontWeight: 600,
        letterSpacing: 1.2,
        lineHeight: 1,
        ...(text === undefined ? { textTransform: "uppercase" as const } : {}),
      }}
    >
      {text === undefined ? children : overline(text)}
    </span>
  );
}
