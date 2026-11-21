import { Area } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Area label="hours" values={[1, 3, 2, 6, 4, 8, 5]} />;
}
