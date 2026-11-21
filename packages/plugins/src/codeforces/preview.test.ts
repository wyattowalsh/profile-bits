import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { codeforcesPreviewElement, codeforcesPreviewNode } from "./preview.js";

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

const MARCH_15 = Math.floor(Date.UTC(2026, 2, 15, 12) / 1000);

const DUMP = {
  user: { handle: "tourist", rating: 1842, rank: "candidate master" },
  contests: [
    {
      contestId: 3,
      contestName: "Round 3",
      rank: 2,
      ratingUpdateTimeSeconds: MARCH_15,
    },
  ],
};

describe("codeforces preview", () => {
  it("previews the default rating card and the contests card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const rating = (await fromJsx(
      codeforcesPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(rating)).toEqual(
      expect.arrayContaining(["Rating", "1842", "tourist · candidate master"]),
    );
    const contests = (await codeforcesPreviewNode({
      widget: "codeforces-contests",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(contests)).toEqual(
      expect.arrayContaining(["2nd", "Round 3", "March 2026"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
