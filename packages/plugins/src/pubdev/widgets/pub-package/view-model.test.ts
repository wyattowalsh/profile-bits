import { describe, expect, it, vi } from "vitest";
import { EMPTY_SENTENCE, viewModel } from "./view-model.js";

const DUMP = {
  name: "http",
  version: "1.2.0",
  description: "HTTP client",
  score: 80,
};

describe("pub-package view model", () => {
  it("reads the dump without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(viewModel(DUMP)).toEqual({
      empty: false,
      title: "http",
      description: "HTTP client",
      stats: [
        {
          label: "Version",
          value: "1.2.0",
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
