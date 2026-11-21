import { describe, expect, it, vi } from "vitest";
import { EMPTY_SENTENCE, viewModel } from "./view-model.js";

const DUMP = {
  "name": "monolog/monolog",
  "description": "Logs",
  "version": "3.0.0",
  "type": "library",
  "license": "MIT",
  "downloads": [
    4,
    10
  ]
};

describe("packagist-downloads view model", () => {
  it("reads the dump without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(viewModel(DUMP)).toEqual({
  "empty": false,
  "title": "monolog/monolog",
  "values": [
    4,
    10
  ]
});
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("uses one empty sentence when the selection is missing", () => {
    expect(viewModel({})).toEqual({ empty: true, title: EMPTY_SENTENCE });
    expect(EMPTY_SENTENCE).toBe("No downloads");
  });
});
