import { describe, expect, it, vi } from "vitest";
import { NO_HISTORY, historyViewModel } from "./view-model.js";

describe("historyViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(historyViewModel({ history: [{ newRating: 0 }] }).empty).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(historyViewModel({}).empty).toBe(true);
    expect(historyViewModel({}).title).toBe(NO_HISTORY);
  });
});
