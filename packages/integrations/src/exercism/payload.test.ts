import { describe, expect, it } from "vitest";
import {
  exercismProfile,
  exercismTracks,
  parseExercismProfile,
} from "./payload.js";

describe("exercism payload", () => {
  it("parses a profile and keeps completed 0 without inventing a total", () => {
    expect(
      parseExercismProfile({
        profile: {
          handle: " iHiD ",
          completed_solutions: 0,
          published_solutions: 4,
        },
        tracks: [
          {
            slug: "rust",
            title: " Rust ",
            num_completed_exercises: 0,
            num_exercises: 90,
          },
          { slug: "   " },
        ],
      }),
    ).toEqual({
      profile: { handle: "iHiD", completed: 0 },
      tracks: [{ title: "Rust", completed: 0, total: 90 }],
    });
    expect(
      parseExercismProfile({ profile: { handle: "solo" } })?.profile.total,
    ).toBeUndefined();
    expect(
      parseExercismProfile({ profile: { handle: "solo" } })?.tracks,
    ).toEqual([]);
  });

  it("treats a missing handle as an empty identity", () => {
    expect(parseExercismProfile(null)).toBeNull();
    expect(parseExercismProfile({})).toBeNull();
    expect(parseExercismProfile({ profile: { handle: "   " } })).toBeNull();
  });

  it("reads a normalized dump without inventing omitted fields", () => {
    expect(
      exercismProfile({
        profile: { handle: "iHiD", completed: 0 },
        tracks: [],
      }),
    ).toEqual({ handle: "iHiD", completed: 0 });
    expect(exercismProfile({ tracks: [] })).toBeNull();
    expect(
      exercismTracks({ tracks: [{ title: "Rust", completed: 1 }] })[0]?.total,
    ).toBeUndefined();
    expect(exercismTracks({ profile: { handle: "iHiD" } })).toEqual([]);
  });
});
