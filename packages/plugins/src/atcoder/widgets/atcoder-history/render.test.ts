import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderHistorySvg } from "./render.js";
import { historyViewModel, NO_HISTORY } from "./view-model.js";
import { HistoryWidget } from "./widget.js";

const WIDGET_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "widget.tsx"),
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

const PAYLOAD = {
  user: "tourist",
  history: [{ contestName: "ABC", newRating: 0 }, { newRating: 2 }],
};

describe("atcoder-history render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Sparkline");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(HistoryWidget, historyViewModel(PAYLOAD)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(expect.arrayContaining(["2"]));
    const svg = await renderHistorySvg({ payload: PAYLOAD, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty sentence when the field is omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(HistoryWidget, historyViewModel({ history: [] })),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_HISTORY);
    const svg = await renderHistorySvg({ payload: { history: [] } });
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
