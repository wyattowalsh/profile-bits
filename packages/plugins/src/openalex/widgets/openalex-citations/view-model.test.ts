import { describe, expect, it, vi } from "vitest";
import { citationsViewModel, NO_CITATIONS } from "./view-model.js";

describe("citationsViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(citationsViewModel({ author: { citedByCount: 0 } }).empty).toBe(
      false,
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(citationsViewModel({}).empty).toBe(true);
    expect(citationsViewModel({}).title).toBe(NO_CITATIONS);
  });
});
