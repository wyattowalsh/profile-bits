import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { modrinthPreviewElement, modrinthPreviewNode } from "./preview.js";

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
  title: "Sodium",
  description: "Renderer",
  downloads: 9,
  followers: 4,
  projectType: "mod",
  versions: [
    {
      title: "0.5.0",
      meta: "3",
    },
  ],
};

describe("modrinth preview", () => {
  it("previews the default card and the opt-in card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      modrinthPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(
      expect.arrayContaining([
        "Sodium",
        "Renderer",
        "Downloads",
        "9",
        "Followers",
        "4",
        "Type",
        "mod",
      ]),
    );
    const secondary = (await modrinthPreviewNode({
      widget: "modrinth-versions",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(secondary)).toEqual(
      expect.arrayContaining(["Sodium", "0.5.0", "3"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
