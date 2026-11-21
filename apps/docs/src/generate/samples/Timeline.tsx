import { Timeline } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Timeline
      events={[
        { label: "Opened", time: "2026-08-01" },
        { label: "Shipped", time: "2026-08-16" },
      ]}
    />
  );
}
