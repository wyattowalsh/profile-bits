import { describe, expect, it } from "vitest";
import {
  parseStackAnswers,
  parseStackUser,
  stackAnswers,
  stackUser,
} from "./payload.js";

describe("stackexchange payload", () => {
  it("keeps reputation 0 and omits a missing reputation", () => {
    expect(
      parseStackUser({
        items: [
          {
            user_id: 1,
            display_name: " Ada ",
            reputation: 0,
            extra: true,
          },
        ],
      }),
    ).toEqual({ userId: 1, displayName: "Ada", reputation: 0 });
    expect(
      parseStackUser({
        items: [{ user_id: 2, display_name: "Grace" }],
      })?.reputation,
    ).toBeUndefined();
    expect(parseStackUser({ items: [] })).toBeNull();
    expect(parseStackUser({ error_id: 404, error_message: "no" })).toBeNull();
  });

  it("keeps answer titles and an explicit zero score", () => {
    expect(
      parseStackAnswers({
        items: [
          { answer_id: 1, title: " How ", score: 0 },
          { answer_id: 2, title: "Why" },
          { answer_id: 3, title: "   ", score: 4 },
        ],
      }),
    ).toEqual([
      { title: "How", score: 0 },
      { title: "Why" },
    ]);
    expect(parseStackAnswers({ items: [] })).toEqual([]);
  });

  it("selects a dump without inventing a score", () => {
    expect(
      stackUser({ user: { userId: 1, displayName: "Ada", reputation: 0 } }),
    ).toEqual({ userId: 1, displayName: "Ada", reputation: 0 });
    expect(stackUser({ user: { displayName: "Ada" } })?.reputation).toBe(
      undefined,
    );
    expect(
      stackAnswers({
        answers: [{ title: "How", score: 0 }, { title: "Why" }],
      })[1]?.score,
    ).toBeUndefined();
  });
});
