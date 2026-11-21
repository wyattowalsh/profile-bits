import { describe, expect, it } from "vitest";
import {
  monkeytypePbs,
  monkeytypeProfile,
  parseMonkeytypeProfile,
} from "./payload.js";

describe("monkeytype payload", () => {
  it("parses a profile and keeps wpm 0 without inventing xp", () => {
    expect(
      parseMonkeytypeProfile({
        data: {
          name: " typer ",
          typingStats: { completedTests: 0, startedTests: 3 },
          xp: 10,
          streak: 2,
          personalBests: {
            time: { "15": [{ wpm: 0, acc: 98, timestamp: 2 }] },
            words: { "10": [{ wpm: 120, timestamp: 1 }] },
          },
        },
      }),
    ).toEqual({
      profile: { name: "typer", completedTests: 0, xp: 10, streak: 2 },
      pbs: [
        { wpm: 0, acc: 98, timestamp: 2 },
        { wpm: 120, timestamp: 1 },
      ],
    });
    expect(
      parseMonkeytypeProfile({ name: "solo" })?.profile.completedTests,
    ).toBeUndefined();
  });

  it("treats a missing name as an empty identity", () => {
    expect(parseMonkeytypeProfile(null)).toBeNull();
    expect(parseMonkeytypeProfile({ data: {} })).toBeNull();
    expect(parseMonkeytypeProfile({ data: { name: "   " } })).toBeNull();
  });

  it("reads a normalized dump without inventing omitted fields", () => {
    expect(
      monkeytypeProfile({ profile: { name: "typer", xp: 0 }, pbs: [] }),
    ).toEqual({ name: "typer", xp: 0 });
    expect(monkeytypeProfile({ pbs: [] })).toBeNull();
    expect(monkeytypePbs({ pbs: [{ wpm: 0 }] })[0]?.acc).toBeUndefined();
    expect(monkeytypePbs({ profile: { name: "typer" } })).toEqual([]);
  });
});
