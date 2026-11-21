import { describe, expect, it, vi } from "vitest";
import { NO_REPOSITORIES, sourcehutReposViewModel } from "./view-model.js";

describe("sourcehutReposViewModel", () => {
  it("lists repository names and does not fetch", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      sourcehutReposViewModel({
        repositories: [{ name: "sr.ht", description: "hub" }],
      }),
    ).toEqual({
      empty: false,
      title: "",
      items: [{ title: "sr.ht", meta: "hub" }],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("uses one empty sentence when repositories are omitted or empty", () => {
    expect(sourcehutReposViewModel({})).toEqual({
      empty: true,
      title: NO_REPOSITORIES,
    });
    expect(sourcehutReposViewModel({ repositories: [] })).toEqual({
      empty: true,
      title: NO_REPOSITORIES,
    });
  });
});
