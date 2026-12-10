import { describe, expect, it, vi } from "vitest";
import { heatmapViewModel, NO_CALENDAR } from "./view-model.js";

describe("heatmapViewModel", () => {
  it("maps a submission calendar into weeks", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const model = heatmapViewModel({
      userCalendar: {
        submissionCalendar: JSON.stringify({ "1700000000": 2 }),
        extra: "kept",
      },
      unexpected: 1,
    });
    expect(model).toEqual({
      empty: false,
      title: "",
      weeks: [
        {
          days: [{ date: "2023-11-14", count: 2, weekday: 2 }],
        },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders empty copy and omits zero-count days", () => {
    expect(
      heatmapViewModel({
        userCalendar: { submissionCalendar: { "1700000000": 0 } },
        extra: 1,
      }),
    ).toEqual({ empty: true, title: NO_CALENDAR, weeks: [] });
  });

  it("keeps an inactive calendar week between recorded activity", () => {
    const model = heatmapViewModel({
      userCalendar: {
        submissionCalendar: {
          "2026-02-10": 5,
          "2026-01-25": 1,
          "2026-02-01": 0,
        },
      },
    });
    expect(model.weeks).toEqual([
      { days: [{ date: "2026-01-25", count: 1, weekday: 0 }] },
      { days: [] },
      { days: [{ date: "2026-02-10", count: 5, weekday: 2 }] },
    ]);
  });

  it("limits the calendar to 26 elapsed weeks even when activity is sparse", () => {
    const model = heatmapViewModel({
      userCalendar: {
        submissionCalendar: {
          "2026-01-05": 9,
          "2026-12-01": 3,
        },
      },
    });
    expect(model.weeks).toHaveLength(26);
    expect(model.weeks.flatMap((week) => week.days)).toEqual([
      { date: "2026-12-01", count: 3, weekday: 2 },
    ]);
  });
});
