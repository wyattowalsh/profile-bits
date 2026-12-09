import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { exercismPreviewElement, exercismPreviewNode } from "./preview.js";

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
  profile: { handle: "iHiD", completed: 1, total: 4 },
  tracks: [{ title: "Rust", completed: 0, total: 90 }],
};

describe("exercism preview", () => {
  it("previews the default profile card and the tracks card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const profile = (await fromJsx(
      exercismPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(profile)).toEqual(
      expect.arrayContaining(["25%", "iHiD"]),
    );
    const tracks = (await exercismPreviewNode({
      widget: "exercism-tracks",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(tracks)).toEqual(
      expect.arrayContaining(["Rust", "0/90"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
