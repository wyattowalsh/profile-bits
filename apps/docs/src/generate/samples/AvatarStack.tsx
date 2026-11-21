import { AvatarStack } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <AvatarStack
      srcs={[
        "https://avatars.githubusercontent.com/u/583231?v=4",
        "https://avatars.githubusercontent.com/u/9919?v=4",
      ]}
    />
  );
}
