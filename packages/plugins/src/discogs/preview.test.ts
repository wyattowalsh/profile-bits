import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { discogsPreviewElement, discogsPreviewNode } from "./preview.js";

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

const DUMP = {
  profile: { id: "collector", name: "Ada", collectionCount: 0 },
  releases: [{ title: "Album", year: 1999, artist: "Artist" }],
};

describe("discogs preview", () => {
  it("previews the default profile card and the collection card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const profile = (await fromJsx(
      discogsPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(profile)).toEqual(
      expect.arrayContaining(["Ada", "0 in collection"]),
    );
    const collection = (await discogsPreviewNode({
      widget: "discogs-collection",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(collection)).toEqual(
      expect.arrayContaining(["Album", "1999 · Artist"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
