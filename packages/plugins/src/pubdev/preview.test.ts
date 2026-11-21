import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { pubdevPreviewElement, pubdevPreviewNode } from "./preview.js";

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
  "name": "http",
  "version": "1.2.0",
  "description": "HTTP client",
  "score": 80
};

describe("pubdev preview", () => {
  it("previews the default card and the opt-in card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      pubdevPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(
      expect.arrayContaining([
  "http",
  "HTTP client",
  "Version",
  "1.2.0"
]),
    );
    const secondary = (await pubdevPreviewNode({
      widget: "pub-score",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(secondary)).toEqual(
      expect.arrayContaining([
  "http",
  "Pub points",
  "80%"
]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
