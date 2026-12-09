import { describe, expect, it, vi } from "vitest";
import { EMPTY_SENTENCE, viewModel } from "./view-model.js";

const DUMP = {
  name: "rails",
  info: "Ruby on Rails",
  version: "7.1.0",
  license: "MIT",
  downloads: 100,
  versionDownloads: 5,
};

describe("rubygems-gem view model", () => {
  it("reads the dump without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(viewModel(DUMP)).toEqual({
      empty: false,
      title: "rails",
      description: "Ruby on Rails",
      stats: [
        {
          label: "Version",
          value: "7.1.0",
        },
        {
          label: "Downloads",
          value: 100,
        },
        {
          label: "License",
          value: "MIT",
        },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("uses one empty sentence when the selection is missing", () => {
    expect(viewModel({})).toEqual({ empty: true, title: EMPTY_SENTENCE });
    expect(EMPTY_SENTENCE).toBe("No gem");
  });
});
