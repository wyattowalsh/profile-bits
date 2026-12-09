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
});
