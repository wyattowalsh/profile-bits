import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import {
  semanticscholarPreviewElement,
  semanticscholarPreviewNode,
} from "./preview.js";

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
  author: { authorId: "1741101", name: "Oren Etzioni", citationCount: 12 },
  papers: [{ title: "A paper", citationCount: 3 }],
};

describe("semanticscholar preview", () => {
  it("previews the default author card and the papers card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const author = (await fromJsx(
      semanticscholarPreviewElement({ payload: DUMP }),
    )) as TakumiNode;
    expect(collectTexts(author)).toEqual(
      expect.arrayContaining(["Name", "Oren Etzioni", "Citations", "12"]),
    );
    const papers = (await semanticscholarPreviewNode({
      widget: "s2-papers",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(papers)).toEqual(
      expect.arrayContaining(["+12", "Citations"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
