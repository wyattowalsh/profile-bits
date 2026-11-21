import { describe, expect, it } from "vitest";
import {
  dblpAuthor,
  dblpPublications,
  parseDblpAuthor,
  parseDblpPubs,
} from "./payload.js";

describe("dblp payload", () => {
  it("reads a single hit object and an empty publication list", () => {
    expect(
      parseDblpAuthor({
        result: { hits: { hit: { info: { author: "Ada Lovelace" } } } },
      }),
    ).toEqual({ name: "Ada Lovelace" });
    expect(parseDblpPubs({ result: { hits: { "@total": "0" } } })).toEqual([]);
    expect(parseDblpAuthor({ result: { hits: {} } })).toBeNull();
  });

  it("does not invent a URL or a publication count", () => {
    const payload = { author: { name: "Ada Lovelace" } };
    expect(dblpAuthor(payload)?.url).toBeUndefined();
    expect(dblpPublications(payload)).toBeUndefined();
    expect(
      dblpPublications({ author: { name: "Ada" }, publications: [] }),
    ).toEqual([]);
  });
});
