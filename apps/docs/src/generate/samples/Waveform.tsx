import { Waveform } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return <Waveform values={[2, 6, 3, 8, 5, 9, 4]} />;
}
