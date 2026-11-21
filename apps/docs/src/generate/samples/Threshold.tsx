import { Threshold } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Threshold label="quota" limit={100} value={70} />;
}
