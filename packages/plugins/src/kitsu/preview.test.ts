import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { kitsuPreviewElement, kitsuPreviewNode } from "./preview.js";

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
  user: { id: "9", name: "josh", followersCount: 0 },
  entries: [{ status: "completed" }, { status: "current" }],
};

describe("kitsu preview", () => {
  it("previews the default user card and the library card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const user = (await fromJsx(
      kitsuPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(user)).toEqual(
      expect.arrayContaining(["josh", "Followers", "0"]),
    );
    const library = (await kitsuPreviewNode({
      widget: "kitsu-library",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(library)).toEqual(
      expect.arrayContaining(["Current", "Completed"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
