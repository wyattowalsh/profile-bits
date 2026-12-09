import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import {
  stackexchangePreviewElement,
  stackexchangePreviewNode,
} from "./preview.js";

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
  user: { userId: 1, displayName: "Jeff", reputation: 0 },
  answers: [{ title: "How", score: 0 }],
};

describe("stackexchange preview", () => {
  it("previews both widgets without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      stackexchangePreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(
      expect.arrayContaining(["Reputation", "0"]),
    );
    const extra = (await stackexchangePreviewNode({
      widget: "stack-answers",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(extra)).toEqual(expect.arrayContaining(["How", "0"]));
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
