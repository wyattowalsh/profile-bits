import { describe, expect, it } from "vitest";
import {
  lastfmArtists,
  lastfmScrobbles,
  parseLastfmArtists,
  parseLastfmRecent,
  readLastfmCount,
} from "./payload.js";

describe("lastfm payload", () => {
  it("reads play counts that are present and does not coerce a blank string to zero", () => {
    expect(readLastfmCount("0")).toBe(0);
    expect(readLastfmCount(0)).toBe(0);
    expect(readLastfmCount("")).toBeUndefined();
    expect(readLastfmCount(undefined)).toBeUndefined();
    expect(
      parseLastfmRecent({
        recenttracks: {
          track: [{ name: "Song", playcount: "0" }, { name: "Other" }],
          "@attr": { total: "9" },
        },
      }),
    ).toEqual([0]);
    expect(
      parseLastfmRecent({
        recenttracks: {
          track: [{ name: "Song" }],
          "@attr": { total: "0" },
        },
      }),
    ).toEqual([0]);
    expect(
      parseLastfmRecent({
        recenttracks: { track: [{ name: "Song" }] },
      }),
    ).toEqual([]);
  });

  it("parses artist names and omits a missing playcount", () => {
    expect(
      parseLastfmArtists({
        topartists: {
          artist: [
            { name: " Radiohead ", playcount: "0" },
            { name: "Bjork" },
            { name: "   ", playcount: "3" },
          ],
        },
      }),
    ).toEqual([{ name: "Radiohead", playcount: 0 }, { name: "Bjork" }]);
    expect(parseLastfmArtists({ error: 6, message: "no" })).toBeNull();
    expect(parseLastfmRecent({ error: 10, message: "no" })).toBeNull();
  });

  it("selects a dump without inventing a scrobble zero", () => {
    expect(
      lastfmScrobbles({ user: "rj", scrobbleValues: [0, 2], artists: [] }),
    ).toEqual([0, 2]);
    expect(lastfmScrobbles({ user: "rj", artists: [] })).toBeUndefined();
    expect(
      lastfmArtists({
        artists: [{ name: "Bjork" }, { name: "Zero", playcount: 0 }],
      })[0]?.playcount,
    ).toBeUndefined();
    expect(
      lastfmArtists({
        artists: [{ name: "Zero", playcount: 0 }],
      })[0]?.playcount,
    ).toBe(0);
  });
});
