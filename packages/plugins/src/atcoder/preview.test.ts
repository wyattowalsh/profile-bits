import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { atcoderPreviewElement, atcoderPreviewNode } from "./preview.js";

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
  user: "tourist",
  history: [{ contestName: "ABC", newRating: 0 }, { newRating: 2 }],
};

describe("atcoder preview", () => {
  it("previews both widgets without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      atcoderPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(expect.arrayContaining(["2nd"]));
    const extra = (await atcoderPreviewNode({
      widget: "atcoder-history",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(extra)).toEqual(expect.arrayContaining(["2"]));
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
