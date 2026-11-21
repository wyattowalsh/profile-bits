import { describe, expect, it, vi } from "vitest";
import { NO_USER, userViewModel } from "./view-model.js";

describe("userViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(userViewModel({ user: { rating: 0 } }).empty).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(userViewModel({}).empty).toBe(true);
    expect(userViewModel({}).title).toBe(NO_USER);
  });
});
