import { HeatStrip } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <HeatStrip counts={[0, 1, 3, 2, 5, 1, 0]} />;
}
