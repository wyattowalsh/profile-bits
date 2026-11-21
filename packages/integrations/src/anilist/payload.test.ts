import { describe, expect, it } from "vitest";
import {
  anilistActivity,
  anilistParts,
  parseAnilistActivity,
  parseAnilistUser,
} from "./payload.js";

describe("anilist payload", () => {
  it("keeps a zero status count and skips an activity without a label", () => {
    expect(
      parseAnilistUser({
        User: {
          id: 4,
          name: " Ada ",
          statistics: {
            anime: { statuses: [{ status: "COMPLETED", count: 0 }] },
            manga: { count: 2 },
          },
        },
      }),
    ).toEqual({
      id: 4,
      name: "Ada",
      parts: [
        { label: "Anime Completed · 0", value: 0 },
        { label: "Manga · 2", value: 2 },
      ],
    });
    expect(
      parseAnilistActivity({
        Page: {
          activities: [
            {
              createdAt: 10,
              status: "watched",
              media: { title: { romaji: "Show" } },
            },
            { createdAt: 11 },
            null,
          ],
        },
      }),
    ).toEqual([{ at: 10, label: "Show · watched" }]);
    expect(anilistParts({ name: "Ada" })).toBeUndefined();
    expect(anilistParts({ parts: [{ label: "Anime Completed · 0", value: 0 }] })).toEqual([
      { label: "Anime Completed · 0", value: 0 },
    ]);
    expect(anilistActivity({ activity: [] })).toEqual([]);
  });

  it("treats a null user as an empty identity", () => {
    expect(parseAnilistUser({ User: null })).toBeNull();
    expect(parseAnilistActivity({ Page: {} })).toBeNull();
  });
});
