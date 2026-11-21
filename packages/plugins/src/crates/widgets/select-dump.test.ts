import { describe, expect, it, vi } from "vitest";
import {
  CRATES_SPARKLINE_LIMIT,
  cratesCrate,
  cratesDownloads,
} from "./select-dump.js";

const DUMP = {
  crate: {
    name: "serde",
    downloads: 200,
    recent_downloads: 40,
    newest_version: "1.0.1",
    description: "Serialization framework",
  },
  versions: [
    { num: "1.0.1", downloads: 20, yanked: false },
    { num: "1.0.0", downloads: 0 },
  ],
  user: "not-the-identity",
  unexpected: 1,
};

describe("crates select-dump", () => {
  it("reads version downloads and crate stats without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(cratesDownloads(DUMP)).toEqual({
      name: "serde",
      values: [0, 20],
    });
    expect(cratesCrate(DUMP)).toEqual({
      name: "serde",
      description: "Serialization framework",
      stats: [
        { label: "Downloads", value: 200 },
        { label: "Recent", value: 40 },
        { label: "Version", value: "1.0.1" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps a zero download count and does not invent recent", () => {
    expect(
      cratesCrate({
        crate: { name: "serde", downloads: 0, recent_downloads: null },
        extra: true,
      }),
    ).toEqual({
      name: "serde",
      stats: [{ label: "Downloads", value: 0 }],
    });
    expect(
      cratesDownloads({ user: "serde", versions: [{ downloads: 1 }] }),
    ).toBeNull();
    expect(cratesCrate({ user: "serde", downloads: 1 })).toBeNull();
  });

  it("caps the sparkline at the newest versions", () => {
    const versions = [];
    for (let index = 0; index < CRATES_SPARKLINE_LIMIT + 2; index += 1) {
      versions.push({ downloads: index });
    }
    versions.push({ downloads: "skip" });
    const selected = cratesDownloads({
      crate: { name: "serde" },
      versions,
    });
    expect(selected?.values).toHaveLength(CRATES_SPARKLINE_LIMIT);
    expect(selected?.values[0]).toBe(CRATES_SPARKLINE_LIMIT - 1);
    expect(selected?.values[CRATES_SPARKLINE_LIMIT - 1]).toBe(0);
  });

  it("returns null when the crate name or the series is missing", () => {
    expect(cratesDownloads({ crate: { name: "serde" }, extra: 1 })).toBeNull();
    expect(
      cratesDownloads({ crate: { name: "" }, versions: [{ downloads: 1 }] }),
    ).toBeNull();
    expect(cratesCrate({ crate: { downloads: 1 } })).toBeNull();
    expect(cratesCrate({ crate: { name: "serde" } })).toEqual({
      name: "serde",
      stats: [{ label: "Crate", value: "serde" }],
    });
  });
});
