import { describe, expect, it } from "vitest";
import {
  parseRubygemsDump,
  rubygemsSeries,
  rubygemsStat,
} from "./payload.js";

describe("rubygems payload", () => {
  it("parses the gem and orders version downloads before the total", () => {
    const dump = parseRubygemsDump(
      {
        name: "rails",
        downloads: 100,
        version: "7.1.0",
        version_downloads: 5,
        info: " Ruby on Rails ",
        licenses: ["MIT"],
        extra: true,
      },
      "rails",
    );
    expect(dump).toEqual({
      name: "rails",
      info: "Ruby on Rails",
      version: "7.1.0",
      license: "MIT",
      downloads: 100,
      versionDownloads: 5,
    });
    expect(rubygemsSeries(dump)).toEqual({ name: "rails", values: [5, 100] });
    expect(rubygemsStat(dump)?.stats).toEqual([
      { label: "Version", value: "7.1.0" },
      { label: "Downloads", value: 100 },
      { label: "License", value: "MIT" },
    ]);
  });

  it("keeps zero and does not invent a missing total", () => {
    const dump = parseRubygemsDump(
      { name: "rails", downloads: 0, version_downloads: 0 },
      "rails",
    );
    expect(dump?.downloads).toBe(0);
    expect(dump?.versionDownloads).toBe(0);
    expect(rubygemsSeries(dump)?.values).toEqual([0, 0]);
    const omitted = parseRubygemsDump({ name: "rails", version: "1" }, "rails");
    expect(omitted?.downloads).toBeUndefined();
    expect(omitted?.versionDownloads).toBeUndefined();
    expect(rubygemsSeries(omitted)).toBeNull();
    expect(rubygemsStat(omitted)?.stats).toEqual([
      { label: "Version", value: "1" },
    ]);
  });

  it("rejects a different gem name", () => {
    expect(parseRubygemsDump({ name: "other" }, "rails")).toBeNull();
    expect(parseRubygemsDump([], "rails")).toBeNull();
  });
});
