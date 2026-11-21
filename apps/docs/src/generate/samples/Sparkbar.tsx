import { Sparkbar } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Sparkbar values={[1, 4, 2, 6, 3, 8, 5]} />;
}
