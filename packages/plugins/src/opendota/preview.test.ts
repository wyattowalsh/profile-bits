import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { opendotaPreviewElement, opendotaPreviewNode } from "./preview.js";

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
  player: { id: "1", name: "Arteezy", rankTier: 80, leaderboardRank: 12 },
  heroes: [{ heroId: 1, name: "Anti-Mage", games: 10, win: 6 }],
};

describe("opendota preview", () => {
  it("previews the default player card and the heroes card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const player = (await fromJsx(
      opendotaPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(player)).toEqual(
      expect.arrayContaining(["Rank", "80", "Leaderboard", "12", "Arteezy"]),
    );
    const heroes = (await opendotaPreviewNode({
      widget: "opendota-heroes",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(heroes)).toEqual(
      expect.arrayContaining(["Anti-Mage", "10", "6"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
