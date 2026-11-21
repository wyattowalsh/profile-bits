import type { WidgetId } from "@profile-bits/core";
import { type Node, renderWasmLayout } from "@profile-bits/renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogPackPreviewNode } from "./catalog-pack-preview";

const samples = [
  ["hn-karma", "pg"],
  ["hn-stories", "Launch HN"],
  ["codewars-honor", "544"],
  ["codewars-kata", "javascript"],
  ["lobsters-karma", "1234"],
  ["lobsters-stories", "A field guide to small compilers"],
  ["crates-crate", "Serialization framework"],
  ["crates-downloads", "serde"],
  ["reddit-karma", "100"],
  ["reddit-posts", "Hello profile-bits"],
  ["npm-downloads", "2520"],
  ["npm-package", "react"],
  ["pypi-downloads", "requests"],
  ["pypi-project", "2.32.3"],
  ["bsky-profile", "Alice"],
  ["bsky-posts", "Hello sky"],
  ["devto-articles", "Hello Dev"],
  ["devto-reactions", "ben"],
  ["codeforces-rating", "3650"],
  ["codeforces-contests", "Round 1"],
] satisfies [WidgetId, string][];

function textIn(node: Node): string[] {
  if (node.type === "text") {
    return [node.text];
  }
  if (node.type === "container") {
    return (node.children ?? []).flatMap(textIn);
  }
  return [];
}

describe("catalog pack preview fixtures", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(samples)(
    "renders deterministic %s cards without HTTP",
    async (widget, sample) => {
      const fetch = vi
        .spyOn(globalThis, "fetch")
        .mockRejectedValue(new Error("Catalog fixtures must render offline"));
      const card = await catalogPackPreviewNode(widget, "dark");
      const repeatCard = await catalogPackPreviewNode(widget, "dark");
      if (card === undefined || repeatCard === undefined) {
        throw new Error(`Missing preview fixture for ${widget}`);
      }

      expect(textIn(card)).toContain(sample);
      const png = await renderWasmLayout(card);
      const header = new DataView(png.buffer, png.byteOffset, png.byteLength);
      expect(header.getUint32(0)).toBe(0x89504e47);
      expect(header.getUint32(4)).toBe(0x0d0a1a0a);
      expect(header.getUint32(16)).toBe(480);
      expect(header.getUint32(20)).toBe(160);
      expect(await renderWasmLayout(repeatCard)).toEqual(png);
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("forwards the selected theme to the widget", async () => {
    const light = await catalogPackPreviewNode("hn-karma", "light");
    const dark = await catalogPackPreviewNode("hn-karma", "dark");
    if (light === undefined || dark === undefined) {
      throw new Error("Missing Hacker News karma preview fixture");
    }
    expect(textIn(light)).toEqual(textIn(dark));
    expect(light).not.toEqual(dark);
  });

  it("leaves widgets outside the catalog to other fixture builders", async () => {
    await expect(catalogPackPreviewNode("demo")).resolves.toBeUndefined();
    await expect(catalogPackPreviewNode("player")).resolves.toBeUndefined();
  });
});
