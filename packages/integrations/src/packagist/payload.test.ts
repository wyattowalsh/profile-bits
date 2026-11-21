import { describe, expect, it } from "vitest";
import {
  packagistSeries,
  packagistStat,
  parsePackagistDump,
} from "./payload.js";

const RAW = {
  minified: "composer/2.0",
  packages: {
    "monolog/monolog": [
      {
        name: "monolog/monolog",
        description: " Logs ",
        version: "3.0.0",
        type: "library",
        license: ["MIT"],
        downloads: 10,
        extra: true,
      },
      { name: "monolog/monolog", version: "2.0.0", downloads: 4 },
    ],
  },
};

describe("packagist payload", () => {
  it("parses the newest metadata and reverses version downloads", () => {
    expect(parsePackagistDump(RAW, "monolog/monolog")).toEqual({
      name: "monolog/monolog",
      description: "Logs",
      version: "3.0.0",
      type: "library",
      license: "MIT",
      downloads: [4, 10],
    });
  });

  it("keeps a real zero and omits a missing download count", () => {
    expect(
      parsePackagistDump(
        {
          packages: {
            "a/b": [{ name: "a/b", version: "1.0.0", downloads: 0 }],
          },
        },
        "a/b",
      )?.downloads,
    ).toEqual([0]);
    const omitted = parsePackagistDump(
      { packages: { "a/b": [{ name: "a/b", version: "1.0.0" }] } },
      "a/b",
    );
    expect(omitted).toEqual({
      name: "a/b",
      version: "1.0.0",
      downloads: [],
    });
    expect(omitted?.downloads).not.toContain(0);
    expect(packagistSeries(omitted)).toBeNull();
    expect(packagistStat({ name: "a/b" })?.stats).toEqual([
      { label: "Package", value: "a/b" },
    ]);
  });

  it("rejects an empty package list and a negative count", () => {
    expect(parsePackagistDump({ packages: {} }, "a/b")).toBeNull();
    expect(
      parsePackagistDump(
        { packages: { "a/b": [{ name: "a/b", downloads: -1 }] } },
        "a/b",
      )?.downloads,
    ).toEqual([]);
  });
});
