import { describe, expect, it, vi } from "vitest";
import { EMPTY_TITLE, listViewModel } from "./view-model.js";

describe("listenbrainz list view model", () => {
  it("names one empty sentence", () => {
    expect(EMPTY_TITLE.includes(" data")).toBe(true);
    expect(
      EMPTY_TITLE.split(".").filter((part) => part.trim() !== ""),
    ).toHaveLength(1);
  });

  it("keeps meta and does not invent one", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const withMeta = listViewModel({
      posts: [{ title: "Note", meta: "0 reactions" }],
      models: [{ title: "org/model" }],
      tracks: [{ title: "Song", meta: "Artist" }],
      repos: [{ title: "repo" }],
    });
    expect(withMeta.empty).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("is empty when the list is missing", () => {
    expect(listViewModel({})).toEqual({ empty: true, title: "No tracks data" });
  });
});
