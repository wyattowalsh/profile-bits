import type { WidgetId } from "@profile-bits/core";
import { type Node, renderWasmLayout } from "@profile-bits/renderer";
import { afterEach, expect, it, vi } from "vitest";
import { originalPackPreviewNode } from "./original-pack-preview";

const FIXTURE_CASES = [
  ["editors", "VS Code"],
  ["projects", "profile-bits"],
  ["os", "Mac"],
  ["langs", "TypeScript"],
  ["latest", "Atom Item 1"],
  ["now-playing", "Mr. Brightside"],
  ["top", "Blinding Lights"],
  ["solved", "123"],
  ["heatmap", "█"],
  ["ratings", "2740"],
  ["game", "hikaru vs opponent"],
  ["player", "Octo"],
  ["recent", "Half-Life"],
] as const satisfies readonly (readonly [WidgetId, string])[];

afterEach(() => vi.restoreAllMocks());

function cardText(node: Node): string {
  if (node.type === "text") return node.text;
  return node.type === "container"
    ? (node.children ?? []).map(cardText).join(" ")
    : "";
}

it.each(FIXTURE_CASES)(
  "renders %s fixture content as a 480×160 PNG with no network",
  async (widget, content) => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Fixture previews must render offline"));
    const node = await originalPackPreviewNode(widget, "dark");
    if (node === undefined) throw new Error(`Missing preview for ${widget}`);

    expect(cardText(node)).toContain(content);
    const png = await renderWasmLayout(node);
    const header = new DataView(png.buffer, png.byteOffset, png.byteLength);
    expect(header.getUint32(0)).toBe(0x89504e47);
    expect(header.getUint32(4)).toBe(0x0d0a1a0a);
    expect(header.getUint32(12)).toBe(0x49484452);
    expect(header.getUint32(16)).toBe(480);
    expect(header.getUint32(20)).toBe(160);
    expect(fetch).not.toHaveBeenCalled();
  },
);

it("renders identical PNG bytes for repeated RSS fixture requests", async () => {
  const first = await originalPackPreviewNode("latest", "light");
  const second = await originalPackPreviewNode("latest", "light");
  if (first === undefined || second === undefined) {
    throw new Error("Missing latest fixture");
  }
  expect(await renderWasmLayout(first)).toEqual(await renderWasmLayout(second));
});

it.each(["demo", "stats", "hn-karma"] as const)(
  "leaves %s to its own preview route",
  async (widget) => {
    expect(await originalPackPreviewNode(widget)).toBeUndefined();
  },
);
