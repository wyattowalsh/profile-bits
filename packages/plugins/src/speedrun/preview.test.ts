import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { speedrunPreviewElement, speedrunPreviewNode } from "./preview.js";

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
  user: { id: "abc", name: "Zelda", role: "user" },
  pbs: [{ game: "Ocarina", category: "Any%", place: 1, timeSeconds: 65 }],
};

describe("speedrun preview", () => {
  it("previews the default user card and the personal-bests card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const user = (await fromJsx(
      speedrunPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(user)).toEqual(
      expect.arrayContaining(["Zelda", "user"]),
    );
    const pbs = (await speedrunPreviewNode({
      widget: "speedrun-pbs",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(pbs)).toEqual(
      expect.arrayContaining(["Ocarina", "1:05"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
