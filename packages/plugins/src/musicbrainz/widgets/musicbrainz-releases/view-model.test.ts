import { describe, expect, it, vi } from "vitest";
import { NO_RELEASES, releasesViewModel } from "./view-model.js";

describe("musicbrainz releasesViewModel", () => {
  it("lists a release and omits a missing date without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      releasesViewModel({
        releases: [{ title: "Nevermind", date: "1991" }, { title: "Bleach" }],
      }),
    ).toEqual({
      empty: false,
      title: "",
      items: [{ title: "Nevermind", meta: "1991" }, { title: "Bleach" }],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a release when the dump omits them", () => {
    expect(releasesViewModel({ artist: { id: "x", name: "Nirvana" } })).toEqual(
      {
        empty: true,
        title: NO_RELEASES,
      },
    );
    expect(releasesViewModel({ releases: [] })).toEqual({
      empty: true,
      title: NO_RELEASES,
    });
  });
});
