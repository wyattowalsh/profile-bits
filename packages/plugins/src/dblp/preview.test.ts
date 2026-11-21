import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { dblpPreviewElement, dblpPreviewNode } from "./preview.js";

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
  author: {
    name: "John E. Hopcroft",
    url: "https://dblp.org/pid/h/Hopcroft:John_E",
  },
  publications: [{ title: "Algorithm 447.", year: "1971" }],
};

describe("dblp preview", () => {
  it("previews the default author card and the pubs card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const author = (await fromJsx(
      dblpPreviewElement({ payload: DUMP }),
    )) as TakumiNode;
    expect(collectTexts(author)).toEqual(
      expect.arrayContaining(["Name", "John E. Hopcroft"]),
    );
    const pubs = (await dblpPreviewNode({
      widget: "dblp-pubs",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(pubs)).toContain("Algorithm 447.");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
