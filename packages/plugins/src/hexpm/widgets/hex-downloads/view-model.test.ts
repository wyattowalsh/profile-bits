import { describe, expect, it, vi } from "vitest";
import { EMPTY_SENTENCE, viewModel } from "./view-model.js";

const DUMP = {
  "name": "phoenix",
  "description": "Web",
  "version": "1.7.0",
  "license": "MIT",
  "downloads": 50,
  "series": [
    30,
    20
  ]
};

describe("hex-downloads view model", () => {
  it("reads the dump without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(viewModel(DUMP)).toEqual({
  "empty": false,
  "title": "phoenix",
  "values": [
    30,
    20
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
