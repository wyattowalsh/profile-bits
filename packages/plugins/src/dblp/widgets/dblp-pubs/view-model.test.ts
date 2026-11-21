import { describe, expect, it } from "vitest";
import { dblpPubsViewModel, NO_PUBLICATIONS } from "./view-model.js";

describe("dblpPubsViewModel", () => {
  it("lists titles and uses one empty sentence otherwise", () => {
    expect(
      dblpPubsViewModel({
        publications: [
          { title: "Algorithm 447.", venue: "STOC", year: "1971" },
        ],
      }),
    ).toEqual({
      empty: false,
      title: "",
      items: [{ title: "Algorithm 447.", meta: "STOC 1971" }],
    });
    expect(dblpPubsViewModel({})).toEqual({
      empty: true,
      title: NO_PUBLICATIONS,
    });
    expect(dblpPubsViewModel({ publications: [] })).toEqual({
      empty: true,
      title: NO_PUBLICATIONS,
    });
  });
});
