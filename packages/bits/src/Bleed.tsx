import type { ReactNode } from "react";

export type BleedProps = {
  readonly children?: ReactNode;
};

export function Bleed({ children }: BleedProps) {
  return (
    <div
      tw="flex flex-col w-full"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
      }}
    >
      {children}
    </div>
  );
}
