import type { ReactNode } from "react";

export type SplitPaneProps = {
  readonly start: ReactNode;
  readonly end: ReactNode;
  readonly gap?: number;
};

function splitGap(gap: number): number {
  if (!Number.isFinite(gap) || gap < 0) {
    return 0;
  }
  return gap;
}

export function SplitPane({ start, end, gap = 8 }: SplitPaneProps) {
  const columnGap = splitGap(gap);
  return (
    <div
      tw="w-full"
      style={{
        display: "grid",
        width: "100%",
        gridTemplateColumns: "1fr 1fr",
        gap: columnGap,
      }}
    >
      <div
        tw="flex flex-col"
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          minWidth: 0,
        }}
      >
        {start}
      </div>
      <div
        tw="flex flex-col"
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          minWidth: 0,
        }}
      >
        {end}
      </div>
    </div>
  );
}
