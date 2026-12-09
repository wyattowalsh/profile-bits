import { describe, expect, it, vi } from "vitest";
import { EMPTY_SENTENCE, viewModel } from "./view-model.js";

const DUMP = {
  id: "Newtonsoft.Json",
  version: "13.0.3",
  description: "JSON",
  totalDownloads: 1000,
  authors: "James",
  series: [2, 0],
};

describe("nuget-package view model", () => {
  it("reads the dump without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(viewModel(DUMP)).toEqual({
      empty: false,
      title: "Newtonsoft.Json",
      description: "JSON",
      stats: [
        {
          label: "Version",
          value: "13.0.3",
        },
        {
          label: "Downloads",
          value: 1000,
        },
        {
          label: "Authors",
          value: "James",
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
