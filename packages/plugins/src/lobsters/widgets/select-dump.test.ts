import { describe, expect, it, vi } from "vitest";
import {
  lobstersKarma,
  lobstersStories,
  STORY_LIST_LIMIT,
} from "./select-dump.js";

describe("lobsters select-dump", () => {
  it("reads karma and stories without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(lobstersKarma({ karma: 1234, unexpected: true })).toBe(1234);
    expect(
      lobstersStories({
        stories: [
          { title: "One", score: 2 },
          { title: "Two", score: 0 },
        ],
        unexpected: true,
      }),
    ).toEqual({
      kind: "list",
      items: [
        { title: "One", meta: "2" },
        { title: "Two", meta: "0" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps karma 0 and a negative score", () => {
    expect(lobstersKarma({ karma: 0 })).toBe(0);
    expect(lobstersKarma({ karma: -4 })).toBe(-4);
    expect(
      lobstersStories({ stories: [{ title: "Flagged", score: -1 }] }),
    ).toEqual({
      kind: "list",
      items: [{ title: "Flagged", meta: "-1" }],
    });
  });

  it("quotes a single story that has a plain description", () => {
    expect(
      lobstersStories({
        stories: [
          {
            title: "Where did the ACK go?",
            score: 1,
            description: "<p>html</p>",
            description_plain: "  Breaking things.  ",
          },
        ],
      }),
    ).toEqual({
      kind: "quote",
      text: "Breaking things.",
      attribution: "Where did the ACK go?",
    });
  });

  it("does not invent karma or stories when they are omitted", () => {
    expect(lobstersKarma({ username: "jcs", is_admin: true })).toBeNull();
    expect(lobstersKarma({ karma: "12" })).toBeNull();
    expect(lobstersStories({ username: "jcs", about: "bio" })).toBeNull();
    expect(lobstersStories({ stories: [] })).toBeNull();
    expect(lobstersStories({ stories: [{ score: 1 }] })).toBeNull();
  });

  it("caps the list at four stories", () => {
    const stories = ["a", "b", "c", "d", "e"].map((title) => ({ title }));
    expect(lobstersStories({ stories })).toEqual({
      kind: "list",
      items: [{ title: "a" }, { title: "b" }, { title: "c" }, { title: "d" }],
    });
    expect(STORY_LIST_LIMIT).toBe(4);
  });
});
