import { expect, it, vi } from "vitest";
import { renderWasmLayout, text } from "./index.js";

const { loadNative } = vi.hoisted(() => ({ loadNative: vi.fn() }));
vi.mock("./fonts.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./fonts.js")>()),
  getRenderer: loadNative,
}));

it("encodes a 480×160 PNG without loading the native addon", async () => {
  const png = Buffer.from(
    await renderWasmLayout(
      text({ text: "Preview", style: { fontFamily: "Geist", fontSize: 32 } }),
    ),
  );
  expect(png.subarray(0, 16).toString("hex")).toBe(
    "89504e470d0a1a0a0000000d49484452",
  );
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([480, 160]);
  expect(loadNative).not.toHaveBeenCalled();
});
