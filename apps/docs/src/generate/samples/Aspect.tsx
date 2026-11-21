import { Aspect, Text } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Aspect ratio={2}>
      <Text>Aspect</Text>
    </Aspect>
  );
}
