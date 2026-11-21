import { describe, expect, it, vi } from "vitest";
import { NO_STORIES, storiesViewModel } from "./view-model.js";

describe("storiesViewModel", () => {
  it("lists titled stories without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      storiesViewModel({
        stories: [{ title: "One", score: 2 }, { title: "Two" }],
        unexpected: true,
      }),
    ).toEqual({
      empty: false,
      title: "",
      kind: "list",
      items: [{ title: "One", meta: "2" }, { title: "Two" }],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("quotes one story that has a plain description", () => {
    expect(
      storiesViewModel({
        stories: [
          {
            title: "ACK",
            description_plain: "Breaking things.",
            score: 1,
          },
        ],
      }),
    ).toEqual({
      empty: false,
      title: "",
      kind: "quote",
      text: "Breaking things.",
      attribution: "ACK",
    });
  });

  it("renders empty copy when stories are omitted", () => {
    expect(storiesViewModel({ username: "jcs", karma: 1, extra: 1 })).toEqual({
      empty: true,
      title: NO_STORIES,
    });
  });
});
