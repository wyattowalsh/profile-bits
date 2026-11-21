import { describe, expect, it, vi } from "vitest";
import { npmDownloadPoints, npmPackageFacts } from "./select-dump.js";

describe("npm select-dump", () => {
  it("keeps zero downloads and does not invent a license", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      package: "react",
      downloads: {
        downloads: [
          { day: "2026-10-01", downloads: 2 },
          { day: "2026-10-02", downloads: 0 },
          { day: "2026-10-03", downloads: -4 },
        ],
        extra: 1,
      },
      registry: {
        name: "react",
        "dist-tags": { latest: "19.0.0" },
        unexpected: true,
      },
    };
    expect(npmDownloadPoints(payload)).toEqual([2, 0]);
    expect(npmPackageFacts(payload)).toEqual({
      name: "react",
      version: "19.0.0",
    });
    expect(npmPackageFacts(payload)).not.toHaveProperty("license");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("reads an object license and skips a missing series", () => {
    expect(
      npmPackageFacts({
        registry: {
          name: "left-pad",
          license: { type: "MIT" },
          description: "  pad  ",
        },
      }),
    ).toEqual({
      name: "left-pad",
      license: "MIT",
      description: "pad",
    });
    expect(
      npmDownloadPoints({ downloads: { downloads: [] }, extra: 1 }),
    ).toEqual([]);
    expect(npmPackageFacts({ registry: { description: "only" } })).toBeNull();
  });
});
