import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { stravaPreviewElement, stravaPreviewNode } from "./preview.js";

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
  athlete: { id: 9 },
  activities: [{ id: 1, name: "Run", distance: 0 }],
  totalDistance: 0,
};

describe("strava preview", () => {
  it("previews both widgets without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const primary = (await fromJsx(
      stravaPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(primary)).toEqual(expect.arrayContaining(["0"]));
    const extra = (await stravaPreviewNode({
      widget: "strava-totals",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(extra)).toEqual(
      expect.arrayContaining(["Distance", "0"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
