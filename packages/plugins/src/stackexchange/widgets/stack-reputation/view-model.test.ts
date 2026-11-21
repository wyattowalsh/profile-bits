import { describe, expect, it, vi } from "vitest";
import { NO_REPUTATION, reputationViewModel } from "./view-model.js";

describe("reputationViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(reputationViewModel({ user: { reputation: 0 } }).empty).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(reputationViewModel({}).empty).toBe(true);
    expect(reputationViewModel({}).title).toBe(NO_REPUTATION);
  });
});
