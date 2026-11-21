import type { ReactNode } from "react";

export type WrapProps = {
  readonly children?: ReactNode;
  readonly gap?: number;
};

function wrapGap(gap: number): number {
  if (!Number.isFinite(gap) || gap < 0) {
    return 0;
  }
  return gap;
}

export function Wrap({ children, gap = 8 }: WrapProps) {
  return (
    <div
      tw="flex flex-row w-full"
      style={{
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        width: "100%",
        gap: wrapGap(gap),
      }}
    >
      {children}
    </div>
  );
}
