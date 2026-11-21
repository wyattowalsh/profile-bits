import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderScoresaberScoresSvg } from "./render.js";
import { NO_SCORES, scoresViewModel } from "./view-model.js";
import { ScoresWidget } from "./widget.js";

const WIDGET_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "widget.tsx"),
  "utf8",
);
const VIEW_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "view-model.ts"),
  "utf8",
);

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

describe("scoresaber-scores render", () => {
  it("renders a 480x160 list from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("List");
    expect(VIEW_SOURCE).toContain("scoresaber/payload.ts");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { scores: [{ song: "Song", pp: 0, rank: 1 }] };
    const node = (await fromJsx(
      createElement(ScoresWidget, scoresViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Song", "0 pp · #1"]),
    );
    const svg = await renderScoresaberScoresSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when scores are omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(ScoresWidget, scoresViewModel({ scores: [] })),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_SCORES);
    const svg = await renderScoresaberScoresSvg({ payload: { scores: [] } });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
