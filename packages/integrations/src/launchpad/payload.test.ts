import { describe, expect, it } from "vitest";
import {
  launchpadPerson,
  launchpadPpas,
  parseLaunchpadPerson,
  parseLaunchpadPpas,
} from "./payload.js";

describe("launchpad payload", () => {
  it("keeps karma 0 and omits a null karma", () => {
    expect(parseLaunchpadPerson({ name: "sabdfl", karma: 0 })).toEqual({
      name: "sabdfl",
      karma: 0,
    });
    expect(parseLaunchpadPerson({ name: "sabdfl", karma: null })).toEqual({
      name: "sabdfl",
    });
    expect(parseLaunchpadPpas({ total_size: 0 })).toEqual([]);
    expect(parseLaunchpadPerson({ name: " " })).toBeNull();
  });

  it("does not invent ppas when the dump omits them", () => {
    const payload = { person: { name: "sabdfl" } };
    expect(launchpadPerson(payload)?.karma).toBeUndefined();
    expect(launchpadPpas(payload)).toBeUndefined();
    expect(launchpadPpas({ person: { name: "sabdfl" }, ppas: [] })).toEqual([]);
  });
});
