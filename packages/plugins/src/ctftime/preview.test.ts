import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { ctftimePreviewElement, ctftimePreviewNode } from "./preview.js";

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
  user: { id: 1, nickname: "team", rating: 0 },
  events: [{ label: "Finals", time: "2026" }],
};

describe("ctftime preview", () => {
  it("previews both widgets without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      ctftimePreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(
      expect.arrayContaining(["Rating", "0"]),
    );
    const extra = (await ctftimePreviewNode({
      widget: "ctftime-events",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(extra)).toEqual(
      expect.arrayContaining(["Finals", "2026"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
