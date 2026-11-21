import { describe, expect, it, vi } from "vitest";
import { NO_UPLOADS, uploadsViewModel } from "./view-model.js";

describe("uploadsViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(uploadsViewModel({ uploadValues: [0] }).empty).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(uploadsViewModel({}).empty).toBe(true);
    expect(uploadsViewModel({}).title).toBe(NO_UPLOADS);
  });
});
