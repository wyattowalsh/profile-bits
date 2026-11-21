import { describe, expect, it } from "vitest";
import { launchpadPpasViewModel, NO_PPAS } from "./view-model.js";

describe("launchpadPpasViewModel", () => {
  it("lists PPAs and uses one empty sentence otherwise", () => {
    expect(
      launchpadPpasViewModel({
        ppas: [{ name: "ppa", displayName: "Ubuntu", description: "builds" }],
      }),
    ).toEqual({
      empty: false,
      title: "",
      items: [{ title: "Ubuntu", meta: "builds" }],
    });
    expect(launchpadPpasViewModel({})).toEqual({ empty: true, title: NO_PPAS });
    expect(launchpadPpasViewModel({ ppas: [] })).toEqual({
      empty: true,
      title: NO_PPAS,
    });
  });
});
