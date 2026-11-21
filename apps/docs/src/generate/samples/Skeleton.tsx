import { Skeleton } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Skeleton count={3} />;
}
