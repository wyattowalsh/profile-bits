import { describe, expect, it } from "vitest";
import { nugetSeries, nugetStat, parseNugetDump } from "./payload.js";

describe("nuget payload", () => {
  it("matches the package id and keeps a trailing zero download", () => {
    const dump = parseNugetDump(
      {
        totalHits: 2,
        data: [
          { id: "Other", version: "1.0.0", totalDownloads: 1, versions: [] },
          {
            id: "Newtonsoft.Json",
            version: "13.0.3",
            description: " JSON ",
            totalDownloads: 1000,
            authors: " James ",
            versions: [
              { version: "13.0.1", downloads: 2 },
              { version: "13.0.3", downloads: 0 },
            ],
            extra: true,
          },
        ],
      },
      "newtonsoft.json",
    );
    expect(dump).toEqual({
      id: "Newtonsoft.Json",
      version: "13.0.3",
      description: "JSON",
      totalDownloads: 1000,
      authors: "James",
      series: [2, 0],
    });
    expect(nugetSeries(dump)?.values).toEqual([2, 0]);
    expect(nugetStat(dump)?.stats).toEqual([
      { label: "Version", value: "13.0.3" },
      { label: "Downloads", value: 1000 },
      { label: "Authors", value: "James" },
    ]);
  });

  it("does not invent a total when versions omit downloads", () => {
    const dump = parseNugetDump(
      { data: [{ id: "Newtonsoft.Json", version: "1.0.0", versions: [{}] }] },
      "Newtonsoft.Json",
    );
    expect(dump?.totalDownloads).toBeUndefined();
    expect(dump?.series).toEqual([]);
    expect(nugetSeries(dump)).toBeNull();
    expect(parseNugetDump({ data: [] }, "Newtonsoft.Json")).toBeNull();
  });
});
