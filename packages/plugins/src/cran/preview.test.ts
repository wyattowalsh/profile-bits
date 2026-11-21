import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { cranPreviewElement, cranPreviewNode } from "./preview.js";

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
  "package": "ggplot2",
  "downloads": 12,
  "series": [
    12
  ]
};

describe("cran preview", () => {
  it("previews the default card and the opt-in card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      cranPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(
      expect.arrayContaining([
  "ggplot2",
  "Downloads",
  "12"
]),
    );
    const secondary = (await cranPreviewNode({
      widget: "cran-downloads",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(secondary)).toEqual(
      expect.arrayContaining([
  "ggplot2",
  "Downloads",
  "12"
]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
