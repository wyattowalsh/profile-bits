import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { youtubePreviewElement, youtubePreviewNode } from "./preview.js";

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
  channel: {
    title: "Bits",
    thumbnailUrl: "https://i.ytimg.com/a.jpg",
    subscriberCount: 0,
  },
  uploadValues: [0, 1],
};

describe("youtube preview", () => {
  it("previews both widgets without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      youtubePreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(expect.arrayContaining(["Bits"]));
    const extra = (await youtubePreviewNode({
      widget: "youtube-uploads",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(extra)).toEqual(expect.arrayContaining(["1"]));
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
