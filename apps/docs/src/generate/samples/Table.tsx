import { Table } from "@profile-bits/bits";
import type { ReactElement } from "react";

export function Sample(): ReactElement {
  return (
    <Table
      headers={["lang", "share"]}
      rows={[
        ["TypeScript", "62%"],
        ["Rust", "21%"],
      ]}
    />
  );
}
