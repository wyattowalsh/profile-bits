import { Bracket } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Bracket
      pairs={[
        ["alpha", "beta"],
        ["gamma", "delta"],
      ]}
    />
  );
}
