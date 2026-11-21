import type { ReactNode } from "react";
import { useBitTheme } from "./Theme.js";

export type WellProps = {
  readonly children?: ReactNode;
  readonly padding?: number;
};

function wellPadding(padding: number): number {
  if (!Number.isFinite(padding) || padding < 0) {
    return 0;
  }
  return padding;
}

export function Well({ children, padding = 8 }: WellProps) {
  const theme = useBitTheme();
  const pad = wellPadding(padding);
  return (
    <div
      tw="flex flex-col w-full"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        backgroundColor: theme.card,
        borderColor: theme.border,
        borderWidth: 1,
        paddingTop: pad,
        paddingRight: pad,
        paddingBottom: pad,
        paddingLeft: pad,
      }}
    >
      {children}
    </div>
  );
}
