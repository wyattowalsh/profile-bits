import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderRedditPostsSvg } from "./render.js";
import { redditPostsViewModel } from "./view-model.js";
import { RedditPostsWidget } from "./widget.js";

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

describe("reddit-posts widget", () => {
  it("renders a 480×160 list without HTTP", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      posts: [
        { title: "Hello profile-bits", score: 12, subreddit: "programming" },
      ],
    };
    const svg = await renderRedditPostsSvg({ payload });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/viewBox="0 0 480 160"/);
    const node = (await fromJsx(
      createElement(RedditPostsWidget, redditPostsViewModel(payload)),
    )) as TakumiNode;
    const texts = collectTexts(node);
    expect(texts).toContain("Hello profile-bits");
    expect(texts).toContain("r/programming · 12");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders an empty list when posts are absent", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { about: { data: { name: "spez" } } };
    const svg = await renderRedditPostsSvg({ payload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    const node = (await fromJsx(
      createElement(RedditPostsWidget, redditPostsViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain("No posts");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("posts readers contain no fetch", () => {
    for (const relative of READER_FILES) {
      const text = readFileSync(join(widgetDir, relative), "utf8");
      expect(text, relative).not.toMatch(/\bfetch\s*\(/);
      expect(text, relative).not.toContain("www.reddit.com");
    }
    const selectDump = readFileSync(
      join(widgetDir, "../select-dump.ts"),
      "utf8",
    );
    expect(selectDump).not.toMatch(/\bfetch\s*\(/);
  });
});
