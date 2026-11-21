import { describe, expect, it } from "vitest";
import {
  parseS2Author,
  s2Author,
  s2CitationDelta,
  s2Papers,
} from "./payload.js";

describe("semanticscholar payload", () => {
  it("keeps a zero citation count and omits missing counts", () => {
    const dump = parseS2Author({
      authorId: "1741101",
      citationCount: 0,
      papers: [],
    });
    expect(dump?.author.citationCount).toBe(0);
    expect(dump?.author.paperCount).toBeUndefined();
    expect(dump?.papers).toEqual([]);
    const named = parseS2Author({ authorId: "1741101", name: "Ada" });
    expect(named?.papers).toBeUndefined();
    expect(s2CitationDelta(named)).toBeUndefined();
    expect(s2Papers(named)).toBeUndefined();
    expect(s2Author(named)?.name).toBe("Ada");
  });

  it("returns null without an author id", () => {
    expect(parseS2Author({ name: "Ada" })).toBeNull();
  });
});
