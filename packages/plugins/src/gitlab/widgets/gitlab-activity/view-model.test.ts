import { describe, expect, it, vi } from "vitest";
import { activityViewModel, NO_ACTIVITY } from "./view-model.js";

describe("activityViewModel", () => {
  it("builds the latest event month without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const model = activityViewModel({
      events: [
        { createdAt: "2026-02-02T12:00:00.000Z" },
        { createdAt: "2026-03-15T12:00:00.000Z" },
        { createdAt: "2026-03-15T18:00:00.000Z" },
      ],
    });
    expect(model.empty).toBe(false);
    if (model.empty) {
      return;
    }
    expect(model.monthLabel).toBe("March 2026");
    expect(model.days).toHaveLength(31);
    expect(model.days[14]).toEqual({ n: 15, count: 2 });
    expect(model.days[0]?.count).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent activity when events are omitted", () => {
    expect(activityViewModel({})).toEqual({ empty: true, title: NO_ACTIVITY });
    expect(activityViewModel({ events: [] })).toEqual({
      empty: true,
      title: NO_ACTIVITY,
    });
  });
});
