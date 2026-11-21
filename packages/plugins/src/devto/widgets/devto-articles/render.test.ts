import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderArticlesSvg } from "./render.js";
import { articlesViewModel, NO_ARTICLES } from "./view-model.js";
import { ArticlesWidget } from "./widget.js";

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
  user: { username: "ben" },
  articles: [{ title: "Hello Dev", reactions: 12 }, { title: "Ask DEV" }],
};

describe("devto-articles render", () => {
  it("renders a list card at 480x160 from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("List");
    expect(WIDGET_SOURCE).not.toContain("Quote");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(ArticlesWidget, {
        empty: false,
        title: "",
        items: [{ title: "Hello Dev", meta: "12" }, { title: "Ask DEV" }],
      }),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Hello Dev", "12", "Ask DEV"]),
    );
    const svg = await renderArticlesSvg({ payload: DUMP, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("uses List for a single article and Text when there are none", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const one = (await fromJsx(
      createElement(ArticlesWidget, {
        empty: false,
        title: "",
        items: [{ title: "Solo", meta: "0" }],
      }),
    )) as TakumiNode;
    expect(collectTexts(one)).toEqual(expect.arrayContaining(["Solo", "0"]));
    const soloPayload = { articles: [{ title: "Solo", reactions: 0 }] };
    const svg = await renderArticlesSvg({ payload: soloPayload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    const emptyPayload = { articles: [] };
    const emptyNode = (await fromJsx(
      createElement(ArticlesWidget, articlesViewModel(emptyPayload)),
    )) as TakumiNode;
    expect(collectTexts(emptyNode)).toContain(NO_ARTICLES);
    const empty = await renderArticlesSvg({ payload: emptyPayload });
    expect(empty).toMatch(/width="480"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
