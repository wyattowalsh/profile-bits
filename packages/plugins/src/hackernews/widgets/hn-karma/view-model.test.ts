import { describe, expect, it, vi } from "vitest";
import { karmaViewModel, NO_KARMA } from "./view-model.js";

const DUMP = {
  user: { id: "pg", karma: 155000, extra: true },
  stories: [{ title: "Ignored", score: 1 }],
  unexpected: 1,
};

describe("karmaViewModel", () => {
  it("reads karma, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(karmaViewModel(DUMP)).toEqual({
      empty: false,
      title: "",
      user: "pg",
      karma: 155000,
    });
    expect(
      karmaViewModel({ user: { id: "pg", karma: 0 }, extra: false }),
    ).toEqual({
      empty: false,
      title: "",
      user: "pg",
      karma: 0,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent karma when the dump omits it", () => {
    expect(karmaViewModel({ user: { id: "pg" }, stories: [] })).toEqual({
      empty: true,
      title: NO_KARMA,
    });
    expect(karmaViewModel({ stories: [] })).toEqual({
      empty: true,
      title: NO_KARMA,
    });
  });
});
