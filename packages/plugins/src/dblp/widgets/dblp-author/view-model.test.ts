import { describe, expect, it } from "vitest";
import { dblpAuthorViewModel, NO_AUTHOR } from "./view-model.js";

describe("dblpAuthorViewModel", () => {
  it("omits a URL the dump does not have", () => {
    expect(dblpAuthorViewModel({ author: { name: "Ada Lovelace" } })).toEqual({
      empty: false,
      title: "",
      headers: ["Field", "Value"],
      rows: [["Name", "Ada Lovelace"]],
    });
    expect(dblpAuthorViewModel({})).toEqual({ empty: true, title: NO_AUTHOR });
  });
});
