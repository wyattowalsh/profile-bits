import { Steps } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Steps steps={["Install", "Configure", "Render"]} />;
}
