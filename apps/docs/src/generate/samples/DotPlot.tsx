import { DotPlot } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <DotPlot label="scores" values={[1, 2, 2, 4, 7, 9]} />;
}
