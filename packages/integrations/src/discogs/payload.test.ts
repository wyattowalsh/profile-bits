import { describe, expect, it } from "vitest";
import {
  discogsProfile,
  discogsReleases,
  parseDiscogsCollection,
  parseDiscogsProfile,
} from "./payload.js";

describe("discogs payload", () => {
  it("parses a profile and keeps collection count 0 without inventing a year", () => {
    expect(
      parseDiscogsProfile({
        id: 1,
        username: " collector ",
        name: " Ada ",
        avatar_url: "https://i.discogs.com/a.jpg",
        num_collection: 0,
        extra: true,
      }),
    ).toEqual({
      id: "collector",
      name: "Ada",
      avatarUrl: "https://i.discogs.com/a.jpg",
      collectionCount: 0,
    });
    expect(
      parseDiscogsCollection({
        releases: [
          {
            basic_information: {
              title: " Album ",
              year: 0,
              artists: [{ name: " Artist " }],
            },
          },
          { basic_information: { title: "Bare" } },
          { basic_information: { title: "   " } },
        ],
      }),
    ).toEqual([
      { title: "Album", year: 0, artist: "Artist" },
      { title: "Bare" },
    ]);
  });

  it("treats a missing username as an empty identity", () => {
    expect(parseDiscogsProfile(null)).toBeNull();
    expect(parseDiscogsProfile({})).toBeNull();
    expect(parseDiscogsProfile({ username: "   " })).toBeNull();
    expect(parseDiscogsCollection({ releases: [] })).toEqual([]);
    expect(parseDiscogsCollection({})).toBeNull();
  });

  it("reads a normalized dump without inventing omitted fields", () => {
    expect(
      discogsProfile({ profile: { id: "collector", collectionCount: 0 } }),
    ).toEqual({ id: "collector", collectionCount: 0 });
    expect(discogsProfile({ releases: [] })).toBeNull();
    expect(
      discogsReleases({ releases: [{ title: "Bare" }] })[0]?.year,
    ).toBeUndefined();
    expect(discogsReleases({ profile: { id: "collector" } })).toEqual([]);
  });
});
