import { describe, expect, it } from "vitest";
import { parseNpmDump } from "./payload.js";

const DOWNLOADS = {
  downloads: [
    { downloads: 3, day: "2026-10-01" },
    { downloads: 0, day: "2026-10-02", extra: true },
  ],
  start: "2026-10-01",
  end: "2026-10-02",
  package: "react",
};

const REGISTRY = {
  name: "react",
  description: "UI library",
  license: "MIT",
  "dist-tags": { latest: "19.0.0" },
  unexpected: 1,
};

describe("parseNpmDump", () => {
  it("keeps extra keys and a zero download point", () => {
    const dump = parseNpmDump({
      packageName: "react",
      downloads: DOWNLOADS,
      registry: REGISTRY,
    });
    expect(dump?.package).toBe("react");
    expect(dump?.downloads).toMatchObject({
      package: "react",
      end: "2026-10-02",
    });
    expect(dump?.registry).toMatchObject({ unexpected: 1, license: "MIT" });
    expect(dump?.downloads.downloads).toEqual(DOWNLOADS.downloads);
  });

  it("rejects a missing series, a negative point, and a nameless packument", () => {
    expect(
      parseNpmDump({
        packageName: "react",
        downloads: { error: "missing" },
        registry: REGISTRY,
      }),
    ).toBeNull();
    expect(
      parseNpmDump({
        packageName: "react",
        downloads: { downloads: [{ day: "2026-10-01", downloads: -1 }] },
        registry: REGISTRY,
      }),
    ).toBeNull();
    expect(
      parseNpmDump({
        packageName: "react",
        downloads: DOWNLOADS,
        registry: { description: "no name" },
      }),
    ).toBeNull();
  });
});
