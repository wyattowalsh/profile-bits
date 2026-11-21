import type { ReactNode } from "react";

export type ClusterProps = {
  readonly children?: ReactNode;
  readonly gap?: number;
};

export function Cluster({ children, gap = 8 }: ClusterProps) {
  return (
    <div
      tw="flex flex-row flex-wrap"
      style={{
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap,
        width: "100%",
      }}
    >
      {children}
    </div>
  );
}
