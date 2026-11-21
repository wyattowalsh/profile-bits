import { Slope } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Slope
      from={{ label: "Jan", value: 12 }}
      to={{ label: "Aug", value: 28 }}
    />
  );
}
