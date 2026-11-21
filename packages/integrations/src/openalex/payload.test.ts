import { describe, expect, it } from "vitest";
import {
  openalexAuthor,
  parseOpenalexAuthor,
} from "./payload.js";

describe("openalex payload", () => {
  it("keeps present counts, including zero, and drops extra keys", () => {
    expect(
      parseOpenalexAuthor({
        id: "https://openalex.org/A1",
        display_name: " Ada ",
        works_count: 0,
        cited_by_count: 12,
        extra: true,
      }),
    ).toEqual({
      id: "https://openalex.org/A1",
      displayName: "Ada",
      worksCount: 0,
      citedByCount: 12,
    });
  });

  it("does not invent counts that the author omits", () => {
    expect(
      parseOpenalexAuthor({
        id: "https://openalex.org/A2",
        display_name: "Grace",
      }),
    ).toEqual({
      id: "https://openalex.org/A2",
      displayName: "Grace",
    });
    expect(
      parseOpenalexAuthor({ display_name: "Grace" })?.worksCount,
    ).toBeUndefined();
    expect(
      parseOpenalexAuthor({ display_name: "Grace" })?.citedByCount,
    ).toBeUndefined();
    expect(parseOpenalexAuthor({})).toBeNull();
    expect(parseOpenalexAuthor(null)).toBeNull();
  });

  it("selects a normalized dump", () => {
    expect(
      openalexAuthor({
        author: { displayName: "Ada", worksCount: 0, extra: true },
      }),
    ).toEqual({ displayName: "Ada", worksCount: 0 });
    expect(
      openalexAuthor({ author: { displayName: "Ada" } })?.citedByCount,
    ).toBeUndefined();
  });
});
