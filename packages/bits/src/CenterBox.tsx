import type { ReactNode } from "react";

export type CenterBoxProps = {
  readonly children?: ReactNode;
};

export function CenterBox({ children }: CenterBoxProps) {
  return (
    <div
      tw="flex h-full w-full items-center justify-center"
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
      }}
    >
      {children}
    </div>
  );
}
