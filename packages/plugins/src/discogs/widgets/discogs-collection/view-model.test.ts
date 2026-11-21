import { describe, expect, it, vi } from "vitest";
import { collectionViewModel, NO_COLLECTION } from "./view-model.js";

describe("discogs collectionViewModel", () => {
  it("keeps year 0 and omits a missing artist without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      collectionViewModel({
        releases: [
          { title: "Album", year: 0, artist: "Artist" },
          { title: "Bare" },
        ],
      }),
    ).toEqual({
      empty: false,
      title: "",
      items: [
        { title: "Album", meta: "0 · Artist" },
        { title: "Bare" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a release when the collection is omitted", () => {
    expect(collectionViewModel({ profile: { id: "collector" } })).toEqual({
      empty: true,
      title: NO_COLLECTION,
    });
    expect(collectionViewModel({ releases: [] })).toEqual({
      empty: true,
      title: NO_COLLECTION,
    });
  });
});
