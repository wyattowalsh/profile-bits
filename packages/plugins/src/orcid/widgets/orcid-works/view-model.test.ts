import { describe, expect, it } from "vitest";
import { NO_WORKS, orcidWorksViewModel } from "./view-model.js";

describe("orcidWorksViewModel", () => {
  it("leaves omitted year and type blank", () => {
    expect(
      orcidWorksViewModel({
        works: [{ title: "A system", year: "2012" }],
      }),
    ).toEqual({
      empty: false,
      title: "",
      headers: ["Title", "Year", "Type"],
      rows: [["A system", "2012", ""]],
    });
    expect(orcidWorksViewModel({})).toEqual({ empty: true, title: NO_WORKS });
    expect(orcidWorksViewModel({ works: [] })).toEqual({
      empty: true,
      title: NO_WORKS,
    });
  });
});
