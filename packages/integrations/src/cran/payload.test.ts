import { describe, expect, it } from "vitest";
import { cranSeries, cranStat, parseCranDump } from "./payload.js";

describe("cran payload", () => {
  it("reads the last-month total", () => {
    const dump = parseCranDump(
      [
        {
          downloads: 12,
          start: "2026-10-01",
          end: "2026-11-01",
          package: "ggplot2",
          extra: true,
        },
      ],
      "ggplot2",
    );
    expect(dump).toEqual({ package: "ggplot2", downloads: 12, series: [12] });
    expect(cranStat(dump)?.stats).toEqual([{ label: "Downloads", value: 12 }]);
    expect(cranSeries(dump)?.values).toEqual([12]);
  });

  it("keeps zero and omits a missing count", () => {
    expect(
      parseCranDump([{ package: "ggplot2", downloads: 0 }], "ggplot2"),
    ).toEqual({ package: "ggplot2", downloads: 0, series: [0] });
    const omitted = parseCranDump([{ package: "ggplot2" }], "ggplot2");
    expect(omitted?.downloads).toBeUndefined();
    expect(omitted?.series).toEqual([]);
    expect(cranSeries(omitted)).toBeNull();
    expect(cranStat(omitted)?.stats).toEqual([
      { label: "Package", value: "ggplot2" },
    ]);
  });

  it("rejects an empty list and a different package", () => {
    expect(parseCranDump([], "ggplot2")).toBeNull();
    expect(
      parseCranDump([{ package: "other", downloads: 1 }], "ggplot2"),
    ).toBeNull();
  });
});
