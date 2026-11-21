import { describe, expect, it, vi } from "vitest";
import { NO_TOTALS, totalsViewModel } from "./view-model.js";

describe("totalsViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(totalsViewModel({ totalDistance: 0 }).empty).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(totalsViewModel({}).empty).toBe(true);
    expect(totalsViewModel({}).title).toBe(NO_TOTALS);
  });
});
