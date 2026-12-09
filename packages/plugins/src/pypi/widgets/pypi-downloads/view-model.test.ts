import { describe, expect, it, vi } from "vitest";
import { downloadsViewModel, NO_DOWNLOADS } from "./view-model.js";

describe("downloadsViewModel", () => {
  it("reads the labeled overlapping windows without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      downloadsViewModel({
        package: "requests",
        recent: { data: { last_day: 10, last_week: 0, last_month: 80 } },
        project: { info: { name: "requests" } },
        user: "ignored",
        unexpected: true,
      }),
    ).toEqual({
      empty: false,
      title: "requests",
      periods: [
        { label: "Last day", value: 10 },
        { label: "Last week", value: 0 },
        { label: "Last month", value: 80 },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps zero and the correct labels when the week is absent", () => {
    expect(
      downloadsViewModel({
        recent: { data: { last_day: 0, last_month: 80 }, package: "requests" },
      }),
    ).toEqual({
      empty: false,
      title: "requests",
      periods: [
        { label: "Last day", value: 0 },
        { label: "Last month", value: 80 },
      ],
    });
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
