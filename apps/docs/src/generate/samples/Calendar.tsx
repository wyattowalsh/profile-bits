import { Calendar } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Calendar
      days={[
        { n: 1 },
        { count: 3, n: 2 },
        { count: 1, n: 3 },
        { n: 4 },
        { count: 6, n: 5 },
        { count: 2, n: 6 },
        { n: 7 },
      ]}
      monthLabel="August"
    />
  );
}
