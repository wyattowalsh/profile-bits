import { describe, expect, it, vi } from "vitest";
import { downloadsViewModel, NO_DOWNLOADS } from "./view-model.js";

describe("downloadsViewModel", () => {
  it("reads the recent series without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      downloadsViewModel({
        package: "requests",
        recent: { data: { last_day: 10, last_week: 0, last_month: 80 } },
        project: { info: { name: "requests" } },
        user: "ignored",
        unexpected: true,
      }),
    ).toEqual({ empty: false, title: "requests", values: [10, 0, 80] });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps a single zero without inventing a series", () => {
    expect(
      downloadsViewModel({
        recent: { data: { last_day: 0 }, package: "requests" },
      }),
    ).toEqual({ empty: false, title: "requests", values: [0] });
  });

  it("renders empty copy when recent counts are omitted", () => {
    expect(
      downloadsViewModel({
        project: { info: { name: "requests", version: "1" } },
        recent: { data: {} },
        extra: 1,
      }),
    ).toEqual({ empty: true, title: NO_DOWNLOADS });
  });
});
