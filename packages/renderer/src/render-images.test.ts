import { container, image, text } from "@takumi-rs/helpers";
import { expect, it, vi } from "vitest";
import { render, renderWasmLayout } from "./render.js";
import { renderCard } from "./render-card.js";
import {
  MAX_RENDER_IMAGE_BYTES,
  prepareRenderImages,
  renderImageType,
} from "./render-images.js";

const FIXTURE =
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGM4YST5P0XkxH8GGAMASf8Io5Ls3h4AAAAASUVORK5CYII=";
const ART = "https://avatars.githubusercontent.com/u/1?v=4";
const pngFixture = () => Buffer.from(FIXTURE, "base64");
const node = container({
  children: [image({ src: ART, width: 32, height: 32 }), text("Featured")],
});

it("incorporates the same source into SVG, still PNG, APNG and WASM without a network request", async () => {
  const loader = vi.fn(async () => pngFixture());
  const images = await prepareRenderImages(node, loader);
  expect(loader).toHaveBeenCalledExactlyOnceWith(
    new URL(ART),
    expect.any(AbortSignal),
  );
  expect(images).toHaveLength(1);
  const svg = await renderCard(node, "svg", { images });
  expect(svg.contents).toMatch(/<image\b.*data:image\/png;base64,/);
  expect(svg.contents).not.toContain(ART);
  const png = await renderCard(node, "png", { images });
  const absent = await renderCard(node, "png");
  const wasm = await renderWasmLayout(node, { images });
  expect(png.contents).not.toEqual(absent.contents);
  expect(wasm).not.toEqual(await renderWasmLayout(node));
  for (const bytes of [png.contents, wasm]) {
    const buffer = Buffer.from(bytes);
    expect([buffer.readUInt32BE(16), buffer.readUInt32BE(20)]).toEqual([
      480, 160,
    ]);
  }
  const apng = await renderCard(node, "apng", { images });
  expect(Buffer.from(apng.contents).includes("acTL")).toBe(true);
  expect(apng.contents).not.toEqual((await renderCard(node, "apng")).contents);
  expect(loader).toHaveBeenCalledTimes(1);
});

it("skips non-HTTPS and duplicate sources, and leaves missing image content optional", async () => {
  const loader = vi.fn(async () => {
    throw new Error("image unavailable");
  });
  const card = container({
    children: [
      node,
      image({ src: ART }),
      image({ src: "http://example.com/fallback.png" }),
      image({ src: "https://user@example.com/fallback.png" }),
      image({ src: `data:image/png;base64,${FIXTURE}` }),
    ],
  });
  await expect(prepareRenderImages(card, loader)).resolves.toEqual([]);
  expect(loader).toHaveBeenCalledExactlyOnceWith(
    new URL(ART),
    expect.any(AbortSignal),
  );
  const invalid = await renderCard(node, "svg", {
    images: [{ src: ART, data: new Uint8Array(30) }],
  });
  expect(invalid.contents).toBe((await renderCard(node, "svg")).contents);
});

it("accepts bounded static raster headers and rejects oversized or animated media", async () => {
  const sample = text("Fixture");
  expect(renderImageType(pngFixture())).toBe("image/png");
  expect(renderImageType(await render(sample, "jpeg"))).toBe("image/jpeg");
  expect(renderImageType(await render(sample, "webp"))).toBe("image/webp");
  const large = pngFixture();
  large.writeUInt32BE(4096, 16);
  expect(renderImageType(large)).toBeUndefined();
  expect(
    renderImageType(new Uint8Array(MAX_RENDER_IMAGE_BYTES + 1)),
  ).toBeUndefined();
  const animation = await renderCard(sample, "apng");
  expect(renderImageType(Buffer.from(animation.contents))).toBeUndefined();
});

it("propagates caller cancellation through media preparation", async () => {
  const abort = new AbortController();
  const load = vi.fn(async (_url: URL, signal: AbortSignal) => {
    abort.abort(new Error("caller canceled"));
    signal.throwIfAborted();
    return pngFixture();
  });
  await expect(prepareRenderImages(node, load, abort.signal)).rejects.toThrow(
    "caller canceled",
  );
  expect(load).toHaveBeenCalledTimes(1);
});

it("stops waiting when a loader ignores caller cancellation", async () => {
  const caller = new AbortController();
  const load = vi.fn(() => new Promise<Uint8Array>(() => {}));
  const preparation = prepareRenderImages(node, load, caller.signal);
  await Promise.resolve();
  caller.abort(new Error("caller canceled"));

  await expect(preparation).rejects.toThrow("caller canceled");
  expect(load).toHaveBeenCalledOnce();
});

it("retains previously prepared artwork when the preparation deadline expires", async () => {
  const deadline = new AbortController();
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(deadline.signal);
  try {
    const card = container({
      children: [node, image({ src: "https://example.com/next.png" })],
    });
    const load = vi.fn(async (url: URL) => {
      if (url.href === ART) return pngFixture();
      deadline.abort();
      return new Promise<Uint8Array>(() => {});
    });

    await expect(prepareRenderImages(card, load)).resolves.toEqual([
      { src: ART, data: pngFixture() },
    ]);
    expect(load).toHaveBeenCalledTimes(2);
  } finally {
    timeout.mockRestore();
  }
});
