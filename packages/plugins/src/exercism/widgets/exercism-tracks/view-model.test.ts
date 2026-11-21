import { describe, expect, it, vi } from "vitest";
import { NO_TRACKS, tracksViewModel } from "./view-model.js";

describe("exercism tracksViewModel", () => {
  it("keeps a zero completed count without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      tracksViewModel({
        tracks: [
          { title: "Rust", completed: 0, total: 90 },
          { title: "Go", completed: 2 },
          { title: "Bash" },
        ],
      }),
    ).toEqual({
      empty: false,
      title: "",
      items: [
        { title: "Rust", meta: "0/90" },
        { title: "Go", meta: "2" },
        { title: "Bash" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a track when the dump omits them", () => {
    expect(tracksViewModel({ profile: { handle: "iHiD" } })).toEqual({
      empty: true,
      title: NO_TRACKS,
    });
    expect(tracksViewModel({ tracks: [] })).toEqual({
      empty: true,
      title: NO_TRACKS,
    });
  });
});
