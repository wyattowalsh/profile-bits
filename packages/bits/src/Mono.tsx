import type { ReactNode } from "react";
import { useBitTheme } from "./Theme.js";

/** Generic monospaced family. Geist is the only vendored face. */
export const MONO_FONT = "monospace";

export type MonoProps = {
  readonly children?: ReactNode;
};

export function Mono({ children }: MonoProps) {
  const theme = useBitTheme();
  return (
    <span
      style={{
        color: theme.text,
        fontFamily: MONO_FONT,
        fontSize: 12,
        fontWeight: 400,
      }}
    >
      {children}
    </span>
  );
}
