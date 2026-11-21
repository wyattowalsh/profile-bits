import { text } from "@takumi-rs/helpers";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.doUnmock("node:module");
  vi.resetModules();
});

function failBackendLoads(...unavailable: string[]): void {
  vi.doMock("node:module", async (importOriginal) => {
    const actual = await importOriginal<typeof import("node:module")>();
    return {
      ...actual,
      createRequire(from: string | URL) {
        const require = actual.createRequire(from);
        return (specifier: string) => {
          if (unavailable.includes(specifier)) {
            throw new Error(`${specifier} unavailable`);
          }
          return require(specifier);
        };
      },
    };
  });
}

describe("shared renderer", () => {
  it("shares the vendored WASM renderer when the native loader fails", async () => {
    failBackendLoads("@takumi-rs/core");
    const { getRenderer, getRendererBackend } = await import("./fonts.js");
    const [first, second, backend] = await Promise.all([
      getRenderer(),
      getRenderer(),
      getRendererBackend(),
    ]);
    expect(backend).toBe("wasm");
    expect(second).toBe(first);

    const svg = await first.renderSvg(text("Geist fallback"), {
      width: 480,
      height: 160,
    });
    expect(svg).toMatch(/<svg\b[^>]+width="480"/);
    expect(svg).toContain("<path");
  });

  it("reports initialization failure when both backend loaders fail", async () => {
    failBackendLoads("@takumi-rs/core", "@takumi-rs/wasm/node");
    const { getRenderer } = await import("./fonts.js");
    await expect(getRenderer()).rejects.toMatchObject({
      name: "AggregateError",
      message: "Unable to initialize either Takumi renderer backend",
      errors: [expect.any(Error), expect.any(Error)],
    });
  });
});
