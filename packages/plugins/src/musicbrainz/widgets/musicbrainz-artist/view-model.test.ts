import { describe, expect, it, vi } from "vitest";
import { artistViewModel, NO_ARTIST } from "./view-model.js";

const MBID = "5b11f4ce-a62d-471e-81fc-a69a8278c7da";

describe("musicbrainz artistViewModel", () => {
  it("reads the name and an https image without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      artistViewModel({
        artist: {
          id: MBID,
          name: "Nirvana",
          type: "Group",
          country: "US",
          image: "https://example.com/a.jpg",
        },
      }),
    ).toEqual({
      empty: false,
      title: "",
      name: "Nirvana",
      image: "https://example.com/a.jpg",
      detail: "Group · US",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent an image when the dump omits it", () => {
    expect(artistViewModel({ artist: { id: MBID, name: "Nirvana" } })).toEqual({
      empty: false,
      title: "",
      name: "Nirvana",
    });
    expect(artistViewModel({})).toEqual({ empty: true, title: NO_ARTIST });
  });
});
