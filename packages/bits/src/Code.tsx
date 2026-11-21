import type { ReactNode } from "react";
import { MONO_FONT } from "./Mono.js";
import { useBitTheme } from "./Theme.js";

export type CodeProps = {
  readonly children?: ReactNode;
};

export function Code({ children }: CodeProps) {
  const theme = useBitTheme();
  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        backgroundColor: theme.card,
        borderColor: theme.border,
        borderWidth: 1,
        borderRadius: 6,
        paddingLeft: 8,
        paddingRight: 8,
        paddingTop: 6,
        paddingBottom: 6,
      }}
    >
      <span
        style={{
          color: theme.text,
          fontFamily: MONO_FONT,
          fontSize: 12,
          fontWeight: 400,
          whiteSpace: "pre",
        }}
      >
        {children}
      </span>
    </div>
  );
}
