import { text } from "@takumi-rs/helpers";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.doUnmock("@takumi-rs/core");
  vi.doUnmock("@takumi-rs/wasm/node");
  vi.resetModules();
});

describe("shared renderer", () => {
  it("shares the vendored WASM renderer when the native loader fails", async () => {
    vi.doMock("@takumi-rs/core", () => {
      throw new Error("native loader unavailable");
    });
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
    vi.doMock("@takumi-rs/core", () => {
      throw new Error("native loader unavailable");
    });
    vi.doMock("@takumi-rs/wasm/node", () => {
      throw new Error("vendored WASM unavailable");
    });
    const { getRenderer } = await import("./fonts.js");
    await expect(getRenderer()).rejects.toMatchObject({
      name: "AggregateError",
      message: "Unable to initialize either Takumi renderer backend",
      errors: [expect.any(Error), expect.any(Error)],
    });
  });
});
