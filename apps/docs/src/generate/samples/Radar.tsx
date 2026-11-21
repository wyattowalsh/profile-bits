import { Radar } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Radar
      axes={[
        { label: "Code", value: 80 },
        { label: "Review", value: 55 },
        { label: "Docs", value: 40 },
      ]}
    />
  );
}
