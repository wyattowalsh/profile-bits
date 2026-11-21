import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderPostsSvg } from "./render.js";
import { NO_POSTS, postsViewModel } from "./view-model.js";
import { PostsWidget } from "./widget.js";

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
  profile: { handle: "alice.bsky.social" },
  posts: [
    { text: "Hello sky", likeCount: 4, createdAt: "2024-05-01T12:00:00.000Z" },
    { text: "Second post", likeCount: 0 },
  ],
};

describe("bsky-posts render", () => {
  it("renders a list card at 480x160 from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Timeline");
    expect(WIDGET_SOURCE).toContain("List");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(PostsWidget, {
        empty: false,
        title: "",
        items: [
          { title: "Hello sky", meta: "4", time: "2024-05-01T12:00:00.000Z" },
          { title: "Second post", meta: "0" },
        ],
      }),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Hello sky", "4", "Second post", "0"]),
    );
    const svg = await renderPostsSvg({ payload: DUMP, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("uses Timeline for a single post and Text when there are none", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const one = (await fromJsx(
      createElement(PostsWidget, {
        empty: false,
        title: "",
        items: [{ title: "Solo", time: "2024-05-01T00:00:00.000Z" }],
      }),
    )) as TakumiNode;
    expect(collectTexts(one)).toEqual(
      expect.arrayContaining(["Solo", "2024-05-01T00:00:00.000Z"]),
    );
    const soloPayload = {
      posts: [{ text: "Solo", createdAt: "2024-05-01T00:00:00.000Z" }],
    };
    const svg = await renderPostsSvg({ payload: soloPayload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    const emptyPayload = { posts: [] };
    const emptyNode = (await fromJsx(
      createElement(PostsWidget, postsViewModel(emptyPayload)),
    )) as TakumiNode;
    expect(collectTexts(emptyNode)).toContain(NO_POSTS);
    const empty = await renderPostsSvg({ payload: emptyPayload });
    expect(empty).toMatch(/width="480"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
