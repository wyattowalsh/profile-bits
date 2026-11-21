import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderRedditKarmaSvg } from "./render.js";
import { redditKarmaViewModel } from "./view-model.js";
import { RedditKarmaWidget } from "./widget.js";

const widgetDir = dirname(fileURLToPath(import.meta.url));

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

const READER_FILES = ["view-model.ts", "render.ts", "widget.tsx"] as const;

const PAYLOAD = {
  about: { data: { link_karma: 100, comment_karma: 0, total_karma: 100 } },
};

describe("reddit-karma widget", () => {
  it("renders a 480×160 svg without HTTP", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const svg = await renderRedditKarmaSvg({ payload: PAYLOAD });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/viewBox="0 0 480 160"/);
    const model = redditKarmaViewModel(PAYLOAD);
    const node = (await fromJsx(
      createElement(RedditKarmaWidget, model),
    )) as TakumiNode;
    const texts = collectTexts(node);
    expect(texts).toContain("Link");
    expect(texts).toContain("0");
    expect(texts).toContain("100");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders empty copy without inventing zero", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const svg = await renderRedditKarmaSvg({
      payload: { about: { data: {} } },
    });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    const node = (await fromJsx(
      createElement(
        RedditKarmaWidget,
        redditKarmaViewModel({ about: { data: {} } }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain("No karma");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("karma readers contain no fetch", () => {
    for (const relative of READER_FILES) {
      const text = readFileSync(join(widgetDir, relative), "utf8");
      expect(text, relative).not.toMatch(/\bfetch\s*\(/);
      expect(text, relative).not.toContain("www.reddit.com");
    }
  });
});
