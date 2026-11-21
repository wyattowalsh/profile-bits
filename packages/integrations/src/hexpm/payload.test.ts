import { describe, expect, it } from "vitest";
import { hexpmSeries, hexpmStat, parseHexpmDump } from "./payload.js";

describe("hexpm payload", () => {
  it("reverses newest-first release downloads and keeps the all-time total", () => {
    const dump = parseHexpmDump(
      {
        name: "phoenix",
        latest_stable_version: "1.7.0",
        latest_version: "1.8.0-rc.0",
        meta: { description: " Web ", licenses: ["MIT"], extra: true },
        downloads: { all: 50, recent: 3, week: 1, day: 0 },
        releases: [
          { version: "1.7.0", downloads: 20 },
          { version: "1.6.0", downloads: 30 },
        ],
      },
      "phoenix",
    );
    expect(dump).toEqual({
      name: "phoenix",
      description: "Web",
      version: "1.7.0",
      license: "MIT",
      downloads: 50,
      series: [30, 20],
    });
    expect(hexpmSeries(dump)?.values).toEqual([30, 20]);
    expect(hexpmStat(dump)?.stats).toEqual(
      expect.arrayContaining([{ label: "Downloads", value: 50 }]),
    );
  });

  it("uses summary counts, including zero, when releases omit downloads", () => {
    const dump = parseHexpmDump(
      {
        name: "phoenix",
        downloads: { day: 0, all: 4 },
        releases: [{ version: "1.0.0" }],
      },
      "phoenix",
    );
    expect(dump?.series).toEqual([0, 4]);
    expect(dump?.downloads).toBe(4);
  });

  it("does not invent a download total when the field is absent", () => {
    const dump = parseHexpmDump({ name: "phoenix", releases: [] }, "phoenix");
    expect(dump?.downloads).toBeUndefined();
    expect(dump?.series).toEqual([]);
    expect(hexpmSeries(dump)).toBeNull();
    expect(hexpmStat(dump)?.stats).toEqual([
      { label: "Package", value: "phoenix" },
    ]);
    expect(parseHexpmDump({ name: "other" }, "phoenix")).toBeNull();
  });
});
