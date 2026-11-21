import { describe, expect, it } from "vitest";
import { NO_NODES, osfNodesViewModel } from "./view-model.js";

describe("osfNodesViewModel", () => {
  it("lists nodes and uses one empty sentence otherwise", () => {
    expect(
      osfNodesViewModel({
        nodes: [{ title: "A project", category: "project" }],
      }),
    ).toEqual({
      empty: false,
      title: "",
      items: [{ title: "A project", meta: "project" }],
    });
    expect(osfNodesViewModel({})).toEqual({ empty: true, title: NO_NODES });
    expect(osfNodesViewModel({ nodes: [] })).toEqual({
      empty: true,
      title: NO_NODES,
    });
  });
});
