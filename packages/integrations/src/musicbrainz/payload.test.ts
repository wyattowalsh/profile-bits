import { describe, expect, it } from "vitest";
import {
  musicbrainzArtist,
  musicbrainzReleases,
  parseMusicbrainzArtist,
} from "./payload.js";

const MBID = "5b11f4ce-a62d-471e-81fc-a69a8278c7da";

describe("musicbrainz payload", () => {
  it("parses an artist and keeps a release without inventing a date", () => {
    expect(
      parseMusicbrainzArtist({
        id: MBID.toUpperCase(),
        name: " Nirvana ",
        type: "Group",
        country: "US",
        image: "https://example.com/a.jpg",
        releases: [
          { title: " Nevermind ", date: "1991-09-24" },
          { title: "Bleach" },
        ],
      }),
    ).toEqual({
      artist: {
        id: MBID,
        name: "Nirvana",
        type: "Group",
        country: "US",
        image: "https://example.com/a.jpg",
      },
      releases: [
        { title: "Nevermind", date: "1991-09-24" },
        { title: "Bleach" },
      ],
    });
    expect(
      parseMusicbrainzArtist({ id: MBID, name: "Solo" })?.artist.image,
    ).toBeUndefined();
    expect(
      parseMusicbrainzArtist({ id: MBID, name: "Solo" })?.releases,
    ).toEqual([]);
  });

  it("treats a missing name as an empty identity", () => {
    expect(parseMusicbrainzArtist(null)).toBeNull();
    expect(parseMusicbrainzArtist({ id: MBID })).toBeNull();
    expect(parseMusicbrainzArtist({ id: MBID, name: "   " })).toBeNull();
    expect(
      parseMusicbrainzArtist({ id: MBID, name: "Solo", releases: {} }),
    ).toBeNull();
  });

  it("reads a normalized dump without inventing omitted fields", () => {
    expect(
      musicbrainzArtist({
        artist: { id: MBID, name: "Nirvana", country: "US" },
        releases: [],
      }),
    ).toEqual({ id: MBID, name: "Nirvana", country: "US" });
    expect(musicbrainzArtist({ releases: [] })).toBeNull();
    expect(
      musicbrainzReleases({ releases: [{ title: "Bleach" }] })[0]?.date,
    ).toBeUndefined();
    expect(
      musicbrainzReleases({ artist: { id: MBID, name: "Nirvana" } }),
    ).toEqual([]);
  });
});
