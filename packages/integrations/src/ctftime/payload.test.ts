import { describe, expect, it } from "vitest";
import {
  ctftimeEvents,
  ctftimeUser,
  parseCtftimeUser,
} from "./payload.js";

describe("ctftime payload", () => {
  it("keeps rating 0 and omits a missing rating", () => {
    expect(
      parseCtftimeUser({
        id: 1,
        nickname: " more ",
        rating: 0,
        country: "US",
        events: [
          { name: " DEF CON ", start: "2026-03-15T00:00:00Z", points: 0 },
          { title: "Plaid" },
          { start: "2026-01-01T00:00:00Z" },
        ],
      }),
    ).toEqual({
      user: { id: 1, nickname: "more", rating: 0 },
      events: [
        { label: "DEF CON", time: "2026-03-15T00:00:00Z", points: 0 },
        { label: "Plaid" },
      ],
    });
    expect(parseCtftimeUser({ id: 2, nickname: "team" })?.user.rating).toBe(
      undefined,
    );
    expect(parseCtftimeUser({})).toBeNull();
  });

  it("selects a dump and does not invent event points", () => {
    expect(
      ctftimeUser({
        user: { nickname: "more", rating: 0 },
        events: [],
      }),
    ).toEqual({ nickname: "more", rating: 0 });
    expect(ctftimeUser({ user: { nickname: "more" } })?.rating).toBeUndefined();
    expect(
      ctftimeEvents({
        events: [
          { label: "DEF CON", points: 0 },
          { label: "Plaid" },
        ],
      })[1]?.points,
    ).toBeUndefined();
    expect(
      ctftimeEvents({ events: [{ label: "DEF CON", points: 0 }] })[0]?.points,
    ).toBe(0);
  });
});
