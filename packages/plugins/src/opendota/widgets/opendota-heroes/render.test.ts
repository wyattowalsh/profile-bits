import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderOpendotaHeroesSvg } from "./render.js";
import { heroesViewModel, NO_HEROES } from "./view-model.js";
import { HeroesWidget } from "./widget.js";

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

describe("opendota-heroes render", () => {
  it("renders a 480x160 table from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Table");
    expect(VIEW_SOURCE).toContain("opendota/payload.ts");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      heroes: [{ heroId: 1, name: "Anti-Mage", games: 10, win: 0 }],
    };
    const node = (await fromJsx(
      createElement(HeroesWidget, heroesViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Hero", "Games", "Wins", "Anti-Mage", "10", "0"]),
    );
    const svg = await renderOpendotaHeroesSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when heroes are omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { heroes: [] };
    const node = (await fromJsx(
      createElement(HeroesWidget, heroesViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_HEROES);
    const svg = await renderOpendotaHeroesSvg({ payload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
