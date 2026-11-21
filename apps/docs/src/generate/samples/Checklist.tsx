import { Checklist } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Checklist
      rows={[
        { done: true, label: "Install" },
        { done: false, label: "Render" },
      ]}
    />
  );
}
