import { FileTree } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <FileTree
      entries={[
        { depth: 0, name: "src" },
        { depth: 1, name: "bits" },
        { depth: 2, name: "Sparkline.tsx" },
      ]}
    />
  );
}
