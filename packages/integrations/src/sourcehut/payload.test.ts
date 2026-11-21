import { describe, expect, it } from "vitest";
import {
  parseSourcehutDump,
  sourcehutRepositories,
  sourcehutUser,
} from "./payload.js";

describe("sourcehut payload", () => {
  it("keeps a present empty repository list and omits a missing one", () => {
    const present = parseSourcehutDump({
      data: {
        user: {
          username: "sircmpwn",
          repositories: { results: [] },
        },
      },
    });
    expect(present?.repositories).toEqual([]);
    const omitted = parseSourcehutDump({
      data: { user: { username: "sircmpwn", bio: "  " } },
    });
    expect(omitted).toEqual({ user: { username: "sircmpwn" } });
    expect(omitted?.user).not.toHaveProperty("bio");
    expect(sourcehutRepositories(omitted)).toBeUndefined();
    expect(sourcehutUser({ user: { username: "sircmpwn" } })?.username).toBe(
      "sircmpwn",
    );
  });

  it("returns null for an empty identity", () => {
    expect(parseSourcehutDump({ data: { user: null } })).toBeNull();
    expect(
      parseSourcehutDump({ data: { user: { username: "  " } } }),
    ).toBeNull();
  });
});
