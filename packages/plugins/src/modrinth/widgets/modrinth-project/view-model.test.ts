import { describe, expect, it, vi } from "vitest";
import { EMPTY_SENTENCE, viewModel } from "./view-model.js";

const DUMP = {
  title: "Sodium",
  description: "Renderer",
  downloads: 9,
  followers: 4,
  projectType: "mod",
  versions: [
    {
      title: "0.5.0",
      meta: "3",
    },
  ],
};

describe("modrinth-project view model", () => {
  it("reads the dump without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(viewModel(DUMP)).toEqual({
      empty: false,
      title: "Sodium",
      description: "Renderer",
      stats: [
        {
          label: "Downloads",
          value: 9,
        },
        {
          label: "Followers",
          value: 4,
        },
        {
          label: "Type",
          value: "mod",
        },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("uses one empty sentence when the selection is missing", () => {
    expect(viewModel({})).toEqual({ empty: true, title: EMPTY_SENTENCE });
    expect(EMPTY_SENTENCE).toBe("No project");
  });
});
