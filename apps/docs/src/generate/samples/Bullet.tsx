import { Bullet } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Bullet label="score" max={100} target={85} value={70} />;
}
