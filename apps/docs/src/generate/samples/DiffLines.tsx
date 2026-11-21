import { DiffLines } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <DiffLines
      lines={[
        { kind: "ctx", text: "export function run()" },
        { kind: "del", text: "  return 0;" },
        { kind: "add", text: "  return 1;" },
      ]}
    />
  );
}
