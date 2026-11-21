import { describe, expect, it, vi } from "vitest";
import { NO_SOLVED, solvedViewModel } from "./view-model.js";

const DUMP = {
  matchedUser: {
    submitStatsGlobal: {
      acSubmissionNum: [
        { difficulty: "All", count: 3, submissions: 5 },
        { difficulty: "Hard", count: 0 },
      ],
    },
  },
  unexpected: 1,
};

describe("solvedViewModel", () => {
  it("keeps solved rows, including a zero count", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const model = solvedViewModel(DUMP);
    expect(model).toEqual({
      empty: false,
      title: "",
      meters: [],
      split: [],
      rows: [
        { label: "All", value: 3 },
        { label: "Hard", value: 0 },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders empty copy and does not invent a row", () => {
    expect(
      solvedViewModel({
        matchedUser: { submitStatsGlobal: { acSubmissionNum: [] } },
        extra: 1,
      }),
    ).toEqual({
      empty: true,
      title: NO_SOLVED,
      rows: [],
      meters: [],
      split: [],
    });
  });
});
