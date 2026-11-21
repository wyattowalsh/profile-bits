import { describe, expect, it, vi } from "vitest";
import { NO_KARMA, redditKarmaViewModel } from "./view-model.js";

describe("redditKarmaViewModel", () => {
  it("keeps a zero karma value and does not fetch", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      redditKarmaViewModel({
        about: { data: { link_karma: 2, comment_karma: 0 } },
        unexpected: 1,
      }),
    ).toEqual({
      empty: false,
      title: "",
      rows: [
        { label: "Link", value: 2 },
        { label: "Comment", value: 0 },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders empty copy and does not invent zero", () => {
    expect(redditKarmaViewModel({ about: { data: { name: "spez" } } })).toEqual(
      {
        empty: true,
        title: NO_KARMA,
        rows: [],
      },
    );
  });
});
