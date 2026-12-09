import { describe, expect, it } from "vitest";
import {
  parseSpeedrunLookup,
  parseSpeedrunPbs,
  speedrunPbs,
  speedrunUser,
} from "./payload.js";

describe("speedrun payload", () => {
  it("parses a lookup and keeps place 0 without inventing a time", () => {
    expect(
      parseSpeedrunLookup({
        data: [
          {
            id: "abc123",
            names: { international: " Zelda " },
            role: "user",
            extra: true,
          },
        ],
      }),
    ).toEqual({ id: "abc123", name: "Zelda", role: "user" });
    expect(
      parseSpeedrunPbs({
        data: [
          {
            place: 0,
            game: { data: { names: { international: " Game " } } },
            category: { data: { name: " Any% " } },
            run: { times: { primary_t: 0 } },
          },
          { place: 1, game: { data: { names: { international: "   " } } } },
        ],
      }),
    ).toEqual([{ game: "Game", category: "Any%", place: 0, timeSeconds: 0 }]);
  });

  it("treats an empty lookup as an empty identity and an empty bests list as none", () => {
    expect(parseSpeedrunLookup(null)).toBeNull();
    expect(parseSpeedrunLookup({ data: [] })).toBeNull();
    expect(
      parseSpeedrunLookup({ data: [{ id: "abc", names: {} }] }),
    ).toBeNull();
    expect(parseSpeedrunPbs({ data: [] })).toEqual([]);
    expect(parseSpeedrunPbs({})).toBeNull();
  });

  it("reads a normalized dump without inventing omitted fields", () => {
    expect(
      speedrunUser({ user: { id: "abc", name: "Zelda" }, pbs: [] }),
    ).toEqual({ id: "abc", name: "Zelda" });
    expect(speedrunUser({ pbs: [] })).toBeNull();
    expect(
      speedrunPbs({ pbs: [{ game: "Game", place: 1 }] })[0]?.timeSeconds,
    ).toBeUndefined();
    expect(speedrunPbs({ user: { id: "abc", name: "Zelda" } })).toEqual([]);
  });
});
