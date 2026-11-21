import { Cluster, Text } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Cluster>
      <Text>alpha</Text>
      <Text>beta</Text>
    </Cluster>
  );
}
