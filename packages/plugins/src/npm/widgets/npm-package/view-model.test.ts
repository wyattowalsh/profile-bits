import { describe, expect, it, vi } from "vitest";
import { NO_PACKAGE, packageViewModel } from "./view-model.js";

describe("packageViewModel", () => {
  it("reads latest and license without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      packageViewModel({
        registry: {
          name: "react",
          license: "MIT",
          description: "UI",
          "dist-tags": { latest: "19.0.0" },
          extra: 1,
        },
      }),
    ).toEqual({
      empty: false,
      title: "react",
      version: "19.0.0",
      license: "MIT",
      description: "UI",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a version or license", () => {
    expect(
      packageViewModel({
        registry: { name: "react", unexpected: true },
      }),
    ).toEqual({ empty: false, title: "react" });
    expect(packageViewModel({ registry: { license: "MIT" } })).toEqual({
      empty: true,
      title: NO_PACKAGE,
    });
  });

  it("reads the published version and metadata from a latest-version response", () => {
    expect(
      packageViewModel({
        registry: {
          name: "@types/node",
          version: "24.0.0",
          license: { type: "MIT" },
          description: "Type definitions",
        },
      }),
    ).toEqual({
      empty: false,
      title: "@types/node",
      version: "24.0.0",
      license: "MIT",
      description: "Type definitions",
    });
  });
});
