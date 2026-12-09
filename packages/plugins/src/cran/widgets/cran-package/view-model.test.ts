import { describe, expect, it, vi } from "vitest";
import { EMPTY_SENTENCE, viewModel } from "./view-model.js";

const DUMP = {
  package: "ggplot2",
  downloads: 12,
  series: [12],
};

describe("cran-package view model", () => {
  it("reads the dump without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(viewModel(DUMP)).toEqual({
      empty: false,
      title: "ggplot2",
      stats: [
        {
          label: "Downloads",
          value: 12,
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
