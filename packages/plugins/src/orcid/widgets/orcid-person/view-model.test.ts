import { describe, expect, it } from "vitest";
import { NO_PERSON, orcidPersonViewModel } from "./view-model.js";

describe("orcidPersonViewModel", () => {
  it("counts a present works list, including zero", () => {
    expect(
      orcidPersonViewModel({
        person: { orcid: "0000-0002-1825-0097", name: "Ada" },
        works: [],
      }),
    ).toEqual({ empty: false, title: "", name: "Ada", works: 0 });
  });

  it("does not invent a works count or a name", () => {
    expect(
      orcidPersonViewModel({ person: { orcid: "0000-0002-1825-0097" } }),
    ).toEqual({ empty: true, title: NO_PERSON });
    expect(
      orcidPersonViewModel({
        person: { orcid: "0000-0002-1825-0097", name: "Ada" },
      }),
    ).toEqual({ empty: false, title: "", name: "Ada" });
  });
});
