import { describe, expect, it, vi } from "vitest";
import { EMPTY_SENTENCE, viewModel } from "./view-model.js";

const DUMP = {
  name: "phoenix",
  description: "Web",
  version: "1.7.0",
  license: "MIT",
  downloads: 50,
  series: [30, 20],
};

describe("hex-package view model", () => {
  it("reads the dump without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(viewModel(DUMP)).toEqual({
      empty: false,
      title: "phoenix",
      description: "Web",
      stats: [
        {
          label: "Version",
          value: "1.7.0",
        },
        {
          label: "Downloads",
          value: 50,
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
    expect(EMPTY_SENTENCE).toBe("No package");
  });
});
