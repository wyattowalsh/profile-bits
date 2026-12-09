import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderCardSvg } from "./render.js";
import { EMPTY_SENTENCE, viewModel } from "./view-model.js";
import { Card } from "./widget.js";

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

describe("modrinth-project render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Stat");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(Card, viewModel(DUMP)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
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
    const svg = await renderCardSvg({ payload: DUMP, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty sentence when the selection is missing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(Card, viewModel({})),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(EMPTY_SENTENCE);
    const svg = await renderCardSvg({ payload: {} });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
