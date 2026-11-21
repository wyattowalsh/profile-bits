import { describe, expect, it } from "vitest";
import { normalizeMusicbrainzId } from "./user.js";

const MBID = "5b11f4ce-a62d-471e-81fc-a69a8278c7da";

describe("musicbrainz id", () => {
  it("trims and lowercases an MBID", () => {
    expect(normalizeMusicbrainzId(` ${MBID.toUpperCase()} `)).toBe(MBID);
  });

  it("rejects an empty identity and a URL", () => {
    expect(normalizeMusicbrainzId("")).toBeUndefined();
    expect(normalizeMusicbrainzId("   ")).toBeUndefined();
    expect(normalizeMusicbrainzId("not-a-uuid")).toBeUndefined();
    expect(normalizeMusicbrainzId("https://evil.example")).toBeUndefined();
  });
});
