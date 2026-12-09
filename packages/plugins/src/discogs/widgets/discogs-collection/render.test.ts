import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderDiscogsCollectionSvg } from "./render.js";
import { collectionViewModel, NO_COLLECTION } from "./view-model.js";
import { CollectionWidget } from "./widget.js";

const dir = dirname(fileURLToPath(import.meta.url));
type TakumiNode = { type: string; text?: string; children?: TakumiNode[] };

function collectTexts(node: TakumiNode): string[] {
  const texts: string[] = [];
  if (typeof node.text === "string" && node.text.length > 0) {
    texts.push(node.text);
  }
  for (const child of node.children ?? []) {
    texts.push(...collectTexts(child));
  }
  return texts;
}

describe("discogs-collection render", () => {
  it("renders a 480x160 list from an inline dump without fetching", async () => {
    expect(readFileSync(join(dir, "widget.tsx"), "utf8")).toContain("List");
    expect(readFileSync(join(dir, "view-model.ts"), "utf8")).toContain(
      "discogs/payload.ts",
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      releases: [{ title: "Album", year: 0, artist: "Artist" }],
    };
    const node = (await fromJsx(
      createElement(CollectionWidget, collectionViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Album", "0 · Artist"]),
    );
    const svg = await renderDiscogsCollectionSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when releases are omitted", async () => {
    const node = (await fromJsx(
      createElement(CollectionWidget, collectionViewModel({ releases: [] })),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_COLLECTION);
    const svg = await renderDiscogsCollectionSvg({ payload: { releases: [] } });
    expect(svg).toMatch(/height="160"/);
  });
});
