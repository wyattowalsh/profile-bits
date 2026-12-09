import { describe, expect, it } from "vitest";
import {
  listenCount,
  listenTracks,
  parseListenCount,
  parseListenTracks,
} from "./payload.js";

describe("listenbrainz payload", () => {
  it("keeps a zero listen count and omits a missing artist", () => {
    expect(parseListenCount({ payload: { count: 0 } })).toBe(0);
    expect(
      parseListenTracks({
        payload: {
          listens: [
            {
              track_metadata: { track_name: " Song ", artist_name: " Ada " },
            },
            { track_metadata: { track_name: "Quiet" } },
            { track_metadata: { artist_name: "No title" } },
          ],
        },
      }),
    ).toEqual([{ title: "Song", meta: "Ada" }, { title: "Quiet" }]);
    expect(listenCount({ listenCount: 0 })).toBe(0);
    expect(listenCount({})).toBeUndefined();
    expect(listenTracks({ tracks: [{ title: "Song" }] })).toEqual([
      { title: "Song" },
    ]);
  });

  it("treats a missing count as an empty identity", () => {
    expect(parseListenCount({ payload: {} })).toBeUndefined();
    expect(parseListenCount(null)).toBeNull();
    expect(parseListenTracks({ payload: {} })).toBeNull();
    expect(parseListenTracks({ payload: { listens: [] } })).toEqual([]);
  });
});
