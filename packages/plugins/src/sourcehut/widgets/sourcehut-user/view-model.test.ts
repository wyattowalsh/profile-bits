import { describe, expect, it, vi } from "vitest";
import { NO_USER, sourcehutUserViewModel } from "./view-model.js";

describe("sourcehutUserViewModel", () => {
  it("counts a present repository list, including zero", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      sourcehutUserViewModel({
        user: {
          username: "sircmpwn",
          canonicalName: "~sircmpwn",
          location: "NH",
        },
        repositories: [],
      }),
    ).toEqual({
      empty: false,
      title: "",
      label: "~sircmpwn",
      repoCount: 0,
      detail: "NH",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a repository count when the dump omits it", () => {
    expect(sourcehutUserViewModel({ user: { username: "sircmpwn" } })).toEqual({
      empty: false,
      title: "",
      label: "sircmpwn",
    });
    expect(sourcehutUserViewModel({})).toEqual({ empty: true, title: NO_USER });
  });
});
