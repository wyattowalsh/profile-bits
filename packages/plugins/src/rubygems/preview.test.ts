import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { rubygemsPreviewElement, rubygemsPreviewNode } from "./preview.js";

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
  name: "rails",
  info: "Ruby on Rails",
  version: "7.1.0",
  license: "MIT",
  downloads: 100,
  versionDownloads: 5,
};

describe("rubygems preview", () => {
  it("previews the default card and the opt-in card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      rubygemsPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(
      expect.arrayContaining([
        "rails",
        "Ruby on Rails",
        "Version",
        "7.1.0",
        "Downloads",
        "100",
        "License",
        "MIT",
      ]),
    );
    const secondary = (await rubygemsPreviewNode({
      widget: "rubygems-downloads",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(secondary)).toEqual(
      expect.arrayContaining(["rails", "Downloads", "100"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
