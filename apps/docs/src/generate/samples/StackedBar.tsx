import { StackedBar } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <StackedBar
      parts={[
        { label: "TypeScript", value: 62 },
        { label: "Rust", value: 21 },
        { label: "Go", value: 17 },
      ]}
    />
  );
}
