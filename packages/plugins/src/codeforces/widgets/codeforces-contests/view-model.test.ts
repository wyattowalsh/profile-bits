import { describe, expect, it, vi } from "vitest";
import { contestsViewModel, NO_CONTESTS } from "./view-model.js";

const MARCH_15 = Math.floor(Date.UTC(2026, 2, 15, 12) / 1000);
const FEBRUARY_2 = Math.floor(Date.UTC(2026, 1, 2, 12) / 1000);

describe("contestsViewModel", () => {
  it("builds the latest contest month and keeps a zero place", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const model = contestsViewModel({
      user: { handle: "tourist", rating: 1 },
      contests: [
        {
          contestId: 2,
          contestName: "February round",
          rank: 4,
          ratingUpdateTimeSeconds: FEBRUARY_2,
        },
        {
          contestId: 9,
          contestName: "March round",
          rank: 3,
          ratingUpdateTimeSeconds: MARCH_15,
        },
        {
          contestId: 10,
          contestName: "March again",
          rank: 0,
          ratingUpdateTimeSeconds: MARCH_15 + 1,
        },
      ],
    });
    expect(model.empty).toBe(false);
    if (model.empty) {
      return;
    }
    expect(model.contestName).toBe("March again");
    expect(model.monthLabel).toBe("March 2026");
    expect(model.place).toBe(0);
    expect(model.days).toHaveLength(31);
    expect(model.days[0]).toEqual({ n: 1 });
    expect(model.days[14]).toEqual({ n: 15, count: 2 });
    expect(
      model.days.some((day) => day.n === 2 && day.count !== undefined),
    ).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("omits place when rank is missing and renders empty when there are no contests", () => {
    const model = contestsViewModel({
      contests: [
        {
          contestId: 1,
          contestName: "Round 1",
          ratingUpdateTimeSeconds: MARCH_15,
        },
      ],
    });
    expect(model.empty).toBe(false);
    if (!model.empty) {
      expect(model.place).toBeUndefined();
      expect(model.monthLabel).toBe("March 2026");
    }
    expect(contestsViewModel({ user: { handle: "tourist" } })).toEqual({
      empty: true,
      title: NO_CONTESTS,
    });
    expect(contestsViewModel({ contests: [] })).toEqual({
      empty: true,
      title: NO_CONTESTS,
    });
  });
});
