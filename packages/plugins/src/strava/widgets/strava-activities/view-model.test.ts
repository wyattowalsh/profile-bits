import { describe, expect, it, vi } from "vitest";
import { activitiesViewModel, NO_ACTIVITIES } from "./view-model.js";

describe("activitiesViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      activitiesViewModel({ activities: [{ id: 1, name: "Run", distance: 0 }] })
        .empty,
    ).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(activitiesViewModel({}).empty).toBe(true);
    expect(activitiesViewModel({}).title).toBe(NO_ACTIVITIES);
  });
});
