import { describe, expect, it, vi } from "vitest";
import { NO_SCROBBLES, scrobblesViewModel } from "./view-model.js";

describe("scrobblesViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(scrobblesViewModel({ scrobbleValues: [0] }).empty).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(scrobblesViewModel({}).empty).toBe(true);
    expect(scrobblesViewModel({}).title).toBe(NO_SCROBBLES);
  });
});
