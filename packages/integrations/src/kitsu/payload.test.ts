import { describe, expect, it } from "vitest";
import {
  kitsuEntries,
  kitsuUser,
  parseKitsuLibrary,
  parseKitsuUsers,
} from "./payload.js";

describe("kitsu payload", () => {
  it("parses a user and keeps followers 0 without inventing ratings", () => {
    expect(
      parseKitsuUsers({
        data: [
          {
            id: "9",
            type: "users",
            attributes: {
              name: " josh ",
              followersCount: 0,
              followingCount: 2,
              lifeSpentOnAnime: 30,
            },
          },
        ],
      }),
    ).toEqual({
      id: "9",
      name: "josh",
      followersCount: 0,
      followingCount: 2,
      lifeSpentOnAnime: 30,
    });
    expect(
      parseKitsuLibrary({
        data: [
          { attributes: { status: "completed" } },
          { attributes: { status: "   " } },
          { attributes: { status: "current" } },
        ],
      }),
    ).toEqual([{ status: "completed" }, { status: "current" }]);
  });

  it("treats an empty user list as an empty identity", () => {
    expect(parseKitsuUsers(null)).toBeNull();
    expect(parseKitsuUsers({ data: [] })).toBeNull();
    expect(parseKitsuUsers({ data: [{ id: "1", attributes: {} }] })).toBeNull();
    expect(parseKitsuLibrary({ data: [] })).toEqual([]);
    expect(parseKitsuLibrary({})).toBeNull();
  });

  it("reads a normalized dump without inventing omitted fields", () => {
    expect(
      kitsuUser({
        user: { id: "9", name: "josh", followersCount: 0 },
        entries: [],
      }),
    ).toEqual({ id: "9", name: "josh", followersCount: 0 });
    expect(kitsuUser({ entries: [] })).toBeNull();
    expect(
      kitsuUser({ user: { id: "9", name: "josh" } })?.ratingsCount,
    ).toBeUndefined();
    expect(kitsuEntries({ entries: [{ status: "planned" }] })).toEqual([
      { status: "planned" },
    ]);
    expect(kitsuEntries({ user: { id: "9", name: "josh" } })).toEqual([]);
  });
});
