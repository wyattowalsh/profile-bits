import { describe, expect, it, vi } from "vitest";
import { calendarViewModel, EMPTY_TITLE } from "./view-model.js";

describe("anilist calendar view model", () => {
  it("names one empty sentence", () => {
    expect(EMPTY_TITLE.includes(" data")).toBe(true);
    expect(
      EMPTY_TITLE.split(".").filter((part) => part.trim() !== ""),
    ).toHaveLength(1);
  });

  it("builds the latest month and does not mark empty days as zero", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const at = Math.floor(Date.UTC(2026, 2, 15, 12) / 1000);
    const model = calendarViewModel({
      activity: [{ at, label: "Watched" }],
    });
    expect(model.empty).toBe(false);
    if (!model.empty) {
      expect(model.monthLabel).toBe("March 2026");
      expect(model.label).toBe("Watched");
      expect(model.days.find((day) => day.n === 15)?.count).toBe(1);
      expect(model.days.find((day) => day.n === 1)?.count).toBeUndefined();
    }
    expect(calendarViewModel({ activity: [] })).toEqual({
      empty: true,
      title: "No activity data",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
