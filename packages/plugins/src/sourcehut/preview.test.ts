import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { sourcehutPreviewElement, sourcehutPreviewNode } from "./preview.js";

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
  user: { username: "sircmpwn", canonicalName: "~sircmpwn" },
  repositories: [{ name: "sr.ht", description: "hub" }],
};

describe("sourcehut preview", () => {
  it("previews the default user card and the repos card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const user = (await fromJsx(
      sourcehutPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(user)).toEqual(
      expect.arrayContaining(["User", "~sircmpwn", "Repos", "1"]),
    );
    const repos = (await sourcehutPreviewNode({
      widget: "sourcehut-repos",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(repos)).toEqual(
      expect.arrayContaining(["sr.ht", "hub"]),
    );
    const empty = (await fromJsx(sourcehutPreviewElement({}))) as TakumiNode;
    expect(collectTexts(empty)).toContain("No user data");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
