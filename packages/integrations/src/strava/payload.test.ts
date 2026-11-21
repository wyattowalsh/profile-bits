import { describe, expect, it } from "vitest";
import {
  parseStravaAccessToken,
  parseStravaActivities,
  parseStravaAthlete,
  stravaDistances,
  stravaTotal,
  stravaTotalDistance,
} from "./payload.js";

describe("strava payload", () => {
  it("reads an access token and athlete without logging secrets", () => {
    expect(parseStravaAccessToken({ access_token: " access-token " })).toBe(
      "access-token",
    );
    expect(parseStravaAccessToken({})).toBeNull();
    expect(parseStravaAthlete({ id: 7, username: " ada " })).toEqual({
      id: 7,
      username: "ada",
    });
    expect(parseStravaAthlete({})).toBeNull();
  });

  it("keeps an explicit zero distance and omits a missing one", () => {
    const activities = parseStravaActivities([
      { id: 1, name: " Run ", distance: 0, type: "Run" },
      { id: 2, name: "Walk" },
      { id: 3, name: "   ", distance: 5 },
    ]);
    expect(activities).toEqual([
      { id: 1, name: "Run", distance: 0 },
      { id: 2, name: "Walk" },
    ]);
    expect(activities?.[1]?.distance).toBeUndefined();
    expect(stravaTotalDistance(activities ?? [])).toBe(0);
    expect(
      stravaTotalDistance([{ id: 2, name: "Walk" }]),
    ).toBeUndefined();
  });

  it("selects distances from a dump", () => {
    expect(
      stravaDistances({
        activities: [
          { id: 1, name: "Run", distance: 0 },
          { id: 2, name: "Walk" },
        ],
      }),
    ).toEqual([0]);
    expect(
      stravaTotal({
        activities: [{ id: 1, name: "Run", distance: 0 }],
        totalDistance: 0,
      }),
    ).toBe(0);
    expect(stravaTotal({ activities: [{ id: 2, name: "Walk" }] })).toBe(
      undefined,
    );
  });
});
