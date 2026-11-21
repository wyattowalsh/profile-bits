import { describe, expect, it } from "vitest";
import {
  parseYoutubeChannel,
  parseYoutubeUploads,
  readYoutubeCount,
  youtubeChannel,
  youtubeUploads,
} from "./payload.js";

const THUMB = "https://i.ytimg.com/vi/abc/default.jpg";

describe("youtube payload", () => {
  it("does not coerce a missing subscriberCount string into zero", () => {
    expect(readYoutubeCount("0")).toBe(0);
    expect(readYoutubeCount("12")).toBe(12);
    expect(readYoutubeCount("")).toBeUndefined();
    expect(readYoutubeCount(undefined)).toBeUndefined();
    expect(readYoutubeCount(null)).toBeUndefined();
    const channel = parseYoutubeChannel({
      items: [
        {
          snippet: {
            title: " Ada ",
            thumbnails: { default: { url: THUMB } },
          },
          statistics: { videoCount: "3" },
        },
      ],
    });
    expect(channel).toEqual({
      title: "Ada",
      thumbnailUrl: THUMB,
      videoCount: 3,
    });
    expect(channel?.subscriberCount).toBeUndefined();
    expect(
      parseYoutubeChannel({
        items: [
          {
            snippet: { title: "Ada", thumbnails: { default: { url: THUMB } } },
            statistics: { subscriberCount: "0" },
          },
        ],
      })?.subscriberCount,
    ).toBe(0);
  });

  it("uses videoCount only when search items are absent", () => {
    expect(
      parseYoutubeUploads(
        { items: [{ snippet: { title: "One", publishedAt: "2026-03-15" } }] },
        0,
      ),
    ).toEqual([1]);
    expect(parseYoutubeUploads({ items: [] }, 0)).toEqual([0]);
    expect(parseYoutubeUploads({ items: [] })).toEqual([]);
    expect(parseYoutubeChannel({ items: [] })).toBeNull();
  });

  it("selects a normalized channel without inventing a subscriber count", () => {
    expect(
      youtubeChannel({
        channel: { title: "Ada", thumbnailUrl: THUMB, subscriberCount: 0 },
      })?.subscriberCount,
    ).toBe(0);
    expect(
      youtubeChannel({ channel: { title: "Ada", thumbnailUrl: THUMB } })
        ?.subscriberCount,
    ).toBeUndefined();
    expect(youtubeUploads({ uploadValues: [0] })).toEqual([0]);
    expect(youtubeUploads({ channel: { title: "Ada" } })).toBeUndefined();
  });
});
