import { SplitPane, Text } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <SplitPane end={<Text>end</Text>} start={<Text>start</Text>} />;
}
