import { Funnel } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Funnel
      stages={[
        { label: "Seen", value: 80 },
        { label: "Started", value: 46 },
        { label: "Finished", value: 18 },
      ]}
    />
  );
}
