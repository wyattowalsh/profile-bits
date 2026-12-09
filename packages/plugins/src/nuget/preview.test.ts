import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { nugetPreviewElement, nugetPreviewNode } from "./preview.js";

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
  id: "Newtonsoft.Json",
  version: "13.0.3",
  description: "JSON",
  totalDownloads: 1000,
  authors: "James",
  series: [2, 0],
};

describe("nuget preview", () => {
  it("previews the default card and the opt-in card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      nugetPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(
      expect.arrayContaining([
        "Newtonsoft.Json",
        "JSON",
        "Version",
        "13.0.3",
        "Downloads",
        "1000",
        "Authors",
        "James",
      ]),
    );
    const secondary = (await nugetPreviewNode({
      widget: "nuget-downloads",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(secondary)).toEqual(
      expect.arrayContaining(["Newtonsoft.Json", "Downloads", "0"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
