import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderStoriesSvg } from "./render.js";
import { NO_STORIES, storiesViewModel } from "./view-model.js";
import { StoriesWidget } from "./widget.js";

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
  user: { id: "pg", karma: 12 },
  stories: [{ title: "Launch HN", score: 42 }, { title: "Ask HN" }],
};

describe("hn-stories render", () => {
  it("renders a list card at 480x160 from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("List");
    expect(WIDGET_SOURCE).toContain("Quote");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(StoriesWidget, {
        empty: false,
        title: "",
        items: [{ title: "Launch HN", meta: "42" }, { title: "Ask HN" }],
      }),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Launch HN", "42", "Ask HN"]),
    );
    const svg = await renderStoriesSvg({ payload: DUMP, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("uses Quote for a single story and Text when there are none", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const one = (await fromJsx(
      createElement(StoriesWidget, {
        empty: false,
        title: "",
        items: [{ title: "Solo", meta: "0" }],
      }),
    )) as TakumiNode;
    expect(collectTexts(one)).toEqual(expect.arrayContaining(["Solo", "0"]));
    const soloPayload = { stories: [{ title: "Solo", score: 0 }] };
    const svg = await renderStoriesSvg({ payload: soloPayload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    const emptyPayload = { stories: [] };
    const emptyNode = (await fromJsx(
      createElement(StoriesWidget, storiesViewModel(emptyPayload)),
    )) as TakumiNode;
    expect(collectTexts(emptyNode)).toContain(NO_STORIES);
    const empty = await renderStoriesSvg({ payload: emptyPayload });
    expect(empty).toMatch(/width="480"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
