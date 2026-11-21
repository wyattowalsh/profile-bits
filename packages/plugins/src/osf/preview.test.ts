import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { osfPreviewElement, osfPreviewNode } from "./preview.js";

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
  user: { id: "abcde", fullName: "Ada Lovelace" },
  nodes: [{ title: "A project", category: "project" }],
};

describe("osf preview", () => {
  it("previews the default user card and the nodes card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const user = (await fromJsx(
      osfPreviewElement({ payload: DUMP }),
    )) as TakumiNode;
    expect(collectTexts(user)).toEqual(
      expect.arrayContaining(["Name", "Ada Lovelace", "Nodes", "1"]),
    );
    const nodes = (await osfPreviewNode({
      widget: "osf-nodes",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(nodes)).toContain("A project");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
