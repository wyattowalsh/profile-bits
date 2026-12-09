import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { monkeytypePreviewElement, monkeytypePreviewNode } from "./preview.js";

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
  profile: { name: "typer", completedTests: 8, xp: 0 },
  pbs: [
    { wpm: 0, timestamp: 1 },
    { wpm: 90, timestamp: 2 },
  ],
};

describe("monkeytype preview", () => {
  it("previews the default profile card and the personal-bests card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const profile = (await fromJsx(
      monkeytypePreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(profile)).toEqual(
      expect.arrayContaining(["typer", "Tests", "8", "XP", "0", "WPM", "90"]),
    );
    const pbs = (await monkeytypePreviewNode({
      widget: "monkeytype-pbs",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(pbs)).toContain("WPM");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
