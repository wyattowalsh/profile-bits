import { Gauge } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Gauge label="score" value={72} />;
}
