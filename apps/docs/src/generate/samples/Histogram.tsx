import { Histogram } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Histogram
      bins={[
        { count: 2, label: "0-10" },
        { count: 5, label: "10-20" },
        { count: 3, label: "20-30" },
      ]}
    />
  );
}
