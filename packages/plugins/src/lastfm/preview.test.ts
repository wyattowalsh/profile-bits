import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { lastfmPreviewElement, lastfmPreviewNode } from "./preview.js";

type TakumiNode = {
  type: string;
  text?: string;
  children?: TakumiNode[];
};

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
  user: "rj",
  scrobbleValues: [0, 2],
  artists: [{ name: "Radiohead", playcount: 0 }],
};

describe("lastfm preview", () => {
  it("previews both widgets without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      lastfmPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(expect.arrayContaining(["2"]));
    const extra = (await lastfmPreviewNode({
      widget: "lastfm-artists",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(extra)).toEqual(
      expect.arrayContaining(["Radiohead", "0"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
