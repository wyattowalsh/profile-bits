import { describe, expect, it, vi } from "vitest";
import { EMPTY_SENTENCE, viewModel } from "./view-model.js";

const DUMP = {
  name: "Atlassian",
  avatar: "https://bitbucket.org/account/atlassian/avatar/32/",
  repos: [
    {
      title: "atlas",
      meta: "python",
    },
  ],
};

describe("bitbucket-user view model", () => {
  it("reads the dump without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(viewModel(DUMP)).toEqual({
      empty: false,
      name: "Atlassian",
      avatar: "https://bitbucket.org/account/atlassian/avatar/32/",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("uses one empty sentence when the selection is missing", () => {
    expect(viewModel({})).toEqual({ empty: true, title: EMPTY_SENTENCE });
    expect(EMPTY_SENTENCE).toBe("No user");
  });
});
