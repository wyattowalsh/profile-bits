import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderPostsSvg } from "./render.js";
import { EMPTY_TITLE, postsViewModel } from "./view-model.js";
import { PostsWidget } from "./widget.js";

type TakumiNode = { text?: string; children?: TakumiNode[] };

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

const WIDGET_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "widget.tsx"),
  "utf8",
);

describe("PostsWidget render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).toContain("Timeline");
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { posts: [{ label: "Hello", time: "2026-03-01" }] };
    const svg = await renderPostsSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    const node = await fromJsx(
      createElement(PostsWidget, postsViewModel(payload)),
    );
    expect(node).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty sentence when the field is omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { posts: [] };
    expect(postsViewModel(payload)).toEqual({
      empty: true,
      title: EMPTY_TITLE,
    });
    const node = (await fromJsx(
      createElement(PostsWidget, postsViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(EMPTY_TITLE);
    const svg = await renderPostsSvg({ payload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
