import { Quartile } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Quartile max={30} median={14} min={2} q1={8} q3={21} />;
}
