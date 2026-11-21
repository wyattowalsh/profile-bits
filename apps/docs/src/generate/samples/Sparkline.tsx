import { Sparkline } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Sparkline label="commits" values={[2, 5, 3, 8, 4, 9, 6]} />;
}
