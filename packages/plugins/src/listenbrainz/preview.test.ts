import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import {
  listenbrainzPreviewElement,
  listenbrainzPreviewNode,
} from "./preview.js";

const DUMP = {
  profile: { name: "Ada", handle: "ada" },
  posts: [{ label: "Hello", time: "2026-03-01" }],
  followersCount: 0,
  models: [{ title: "org/model", meta: "text", likes: 2 }],
  pullCount: 4,
  starCount: 0,
  name: "library/nginx",
  listenCount: 4,
  tracks: [{ title: "Song", meta: "Artist" }],
  parts: [{ label: "Anime Completed · 2", value: 2 }],
  activity: [
    {
      at: Math.floor(Date.UTC(2026, 2, 15, 12) / 1000),
      label: "Watched",
    },
  ],
  repos: [{ title: "repo", meta: "0 stars" }],
  stars: 0,
};

describe("listenbrainz preview", () => {
  it("previews both widgets without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const first = await fromJsx(
      listenbrainzPreviewElement({ payload: DUMP, theme: "dark" }),
    );
    expect(first).toBeTruthy();
    const second = await listenbrainzPreviewNode({
      widget: "lb-tracks",
      payload: DUMP,
    });
    expect(second).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
