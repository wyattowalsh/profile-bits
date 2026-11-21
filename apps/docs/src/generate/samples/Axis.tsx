import { Axis } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Axis ticks={["Mon", "Tue", "Wed", "Thu"]} />;
}
