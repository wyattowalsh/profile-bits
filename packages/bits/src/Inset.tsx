import type { ReactNode } from "react";

export type InsetProps = {
  readonly children?: ReactNode;
  readonly padding?: number;
};

function insetPadding(padding: number): number {
  if (!Number.isFinite(padding) || padding < 0) {
    return 0;
  }
  return padding;
}

export function Inset({ children, padding = 8 }: InsetProps) {
  const pad = insetPadding(padding);
  return (
    <div
      tw="flex flex-col w-full"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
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
