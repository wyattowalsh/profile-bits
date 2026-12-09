import { describe, expect, it, vi } from "vitest";
import { NO_NOW_PLAYING, nowPlayingViewModel } from "./view-model.js";

const DUMP = {
  currently_playing: {
    is_playing: true,
    item: {
      name: "Alpha",
      artists: [{ name: "A" }, { name: "B" }],
      album: {
        name: "Album",
        images: [{ url: "https://img.example/a.jpg" }],
      },
      extra: true,
    },
  },
  unexpected: { keep: 1 },
};

describe("nowPlayingViewModel", () => {
  it("reads the current track and does not fetch", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const model = nowPlayingViewModel(DUMP);
    expect(model).toEqual({
      empty: false,
      title: "Alpha",
      artists: "A, B",
      album: "Album",
      statusLabel: "Playing",
      coverUrl: "https://img.example/a.jpg",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("omits a blank cover url", () => {
    const model = nowPlayingViewModel({
      currently_playing: {
        item: {
          name: "Alpha",
          artists: [{ name: "A" }],
          album: { name: "Album" },
        },
      },
    });
    expect(model).toEqual({
      empty: false,
      title: "Alpha",
      artists: "A",
      album: "Album",
      statusLabel: "Playback",
    });
    expect(model).not.toHaveProperty("coverUrl");
  });

  it("keeps and labels a paused current track ahead of listening history", () => {
    const model = nowPlayingViewModel({
      currently_playing: { is_playing: false, item: { name: "Paused track" } },
      recently_played: { items: [{ track: { name: "Previous track" } }] },
    });
    expect(model).toMatchObject({
      title: "Paused track",
      statusLabel: "Paused",
    });
  });

  it("labels recent playback and uses a valid UTC date instead of assuming active playback", () => {
    const model = nowPlayingViewModel({
      currently_playing: null,
      recently_played: {
        items: [
          {
            track: { name: "Previous track" },
            played_at: "2026-12-09T00:10:00+04:00",
          },
        ],
      },
    });
    expect(model).toMatchObject({
      title: "Previous track",
      statusLabel: "Recently played · 2026-12-08 UTC",
    });
  });

  it("renders empty copy and does not invent a track", () => {
    const model = nowPlayingViewModel({
      currently_playing: null,
      recently_played: { items: [] },
      extra: 1,
    });
    expect(model).toEqual({
      empty: true,
      title: NO_NOW_PLAYING,
      artists: "",
      album: "",
    });
  });
});
