import { describe, expect, it } from "vitest";
import { NO_USER, osfUserViewModel } from "./view-model.js";

describe("osfUserViewModel", () => {
  it("counts a present node list, including zero", () => {
    expect(
      osfUserViewModel({
        user: { id: "abcde", fullName: "Ada Lovelace" },
        nodes: [],
      }),
    ).toEqual({ empty: false, title: "", name: "Ada Lovelace", nodes: 0 });
  });

  it("does not invent a node count when the dump omits it", () => {
    expect(osfUserViewModel({ user: { id: "abcde" } })).toEqual({
      empty: true,
      title: NO_USER,
    });
    expect(
      osfUserViewModel({ user: { id: "abcde", fullName: "Ada Lovelace" } }),
    ).toEqual({ empty: false, title: "", name: "Ada Lovelace" });
  });
});
