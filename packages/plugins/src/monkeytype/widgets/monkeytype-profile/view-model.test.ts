import { describe, expect, it, vi } from "vitest";
import { NO_PROFILE, profileViewModel } from "./view-model.js";

describe("monkeytype profileViewModel", () => {
  it("reads tests 0 and the best wpm without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      profileViewModel({
        profile: { name: "typer", completedTests: 0, xp: 4 },
        pbs: [{ wpm: 90 }, { wpm: 110 }],
      }),
    ).toEqual({
      empty: false,
      title: "",
      name: "typer",
      stats: [
        { label: "Tests", value: 0 },
        { label: "XP", value: 4 },
        { label: "WPM", value: 110 },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent stats when the dump omits them", () => {
    expect(profileViewModel({ profile: { name: "typer" }, pbs: [] })).toEqual({
      empty: true,
      title: NO_PROFILE,
    });
    expect(profileViewModel({})).toEqual({ empty: true, title: NO_PROFILE });
  });
});
