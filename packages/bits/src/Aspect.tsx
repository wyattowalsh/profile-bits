import type { ReactNode } from "react";

export type AspectProps = {
  readonly children?: ReactNode;
  readonly ratio?: number;
};

function resolveRatio(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) {
    return 1;
  }
  return ratio;
}

export function Aspect({ children, ratio = 1 }: AspectProps) {
  return (
    <div
      tw="flex flex-col w-full"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        aspectRatio: resolveRatio(ratio),
      }}
    >
      {children}
    </div>
  );
}
