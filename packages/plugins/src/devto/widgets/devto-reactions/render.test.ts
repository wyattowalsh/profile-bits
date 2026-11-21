import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderReactionsSvg } from "./render.js";
import { NO_REACTIONS, reactionsViewModel } from "./view-model.js";
import { ReactionsWidget } from "./widget.js";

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

describe("devto-reactions render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Stat");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      user: { username: "ben" },
      articles: [{ title: "Hello Dev", reactions: 0 }],
    };
    const node = (await fromJsx(
      createElement(ReactionsWidget, {
        empty: false,
        title: "",
        user: "ben",
        reactions: 0,
      }),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Reactions", "0", "ben"]),
    );
    const svg = await renderReactionsSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when reactions are omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      user: { username: "ben" },
      articles: [{ title: "Plain" }],
    };
    const node = (await fromJsx(
      createElement(ReactionsWidget, reactionsViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_REACTIONS);
    const svg = await renderReactionsSvg({ payload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
