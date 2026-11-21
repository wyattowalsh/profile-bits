import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { scoresaberPreviewElement, scoresaberPreviewNode } from "./preview.js";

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
  player: { id: "1", name: "Beet", rank: 2, pp: 10 },
  scores: [{ song: "Song", pp: 0, rank: 1 }],
};

describe("scoresaber preview", () => {
  it("previews the default player card and the scores card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const player = (await fromJsx(
      scoresaberPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(player)).toEqual(
      expect.arrayContaining(["2nd", "Beet · 10 pp"]),
    );
    const scores = (await scoresaberPreviewNode({
      widget: "scoresaber-scores",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(scores)).toEqual(
      expect.arrayContaining(["Song", "0 pp · #1"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
