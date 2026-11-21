import { describe, expect, it } from "vitest";
import { NO_PAPERS, s2PapersViewModel } from "./view-model.js";

describe("s2PapersViewModel", () => {
  it("uses the author citation count, including zero", () => {
    expect(
      s2PapersViewModel({
        author: { authorId: "1741101", citationCount: 0 },
        papers: [{ title: "A paper", citationCount: 4 }],
      }),
    ).toEqual({ empty: false, title: "", value: 0, caption: "Citations" });
  });

  it("does not invent a citation delta when the dump omits it", () => {
    expect(s2PapersViewModel({ author: { authorId: "1741101" } })).toEqual({
      empty: true,
      title: NO_PAPERS,
    });
    expect(
      s2PapersViewModel({
        author: { authorId: "1741101" },
        papers: [{ title: "A paper", citationCount: 4 }],
      }),
    ).toEqual({ empty: false, title: "", value: 4, caption: "A paper" });
  });
});
