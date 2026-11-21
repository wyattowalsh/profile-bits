import { describe, expect, it } from "vitest";
import { orcidPerson, orcidWorks, parseOrcidRecord } from "./payload.js";

describe("orcid payload", () => {
  it("omits a missing name and a missing works list", () => {
    const dump = parseOrcidRecord({
      "orcid-identifier": { path: "0000-0001-2345-678X" },
      person: { name: {} },
    });
    expect(dump).toEqual({ person: { orcid: "0000-0001-2345-678X" } });
    expect(dump?.person).not.toHaveProperty("name");
    expect(dump?.works).toBeUndefined();
    expect(orcidWorks(dump)).toBeUndefined();
    expect(orcidPerson(dump)?.name).toBeUndefined();
  });

  it("keeps an empty works list when the key is present", () => {
    const dump = parseOrcidRecord({
      "orcid-identifier": { path: "0000-0002-1825-0097" },
      person: { name: { "credit-name": { value: "Ada" } } },
      "activities-summary": { works: { group: [] } },
    });
    expect(dump?.works).toEqual([]);
    expect(parseOrcidRecord({ person: {} })).toBeNull();
  });
});
