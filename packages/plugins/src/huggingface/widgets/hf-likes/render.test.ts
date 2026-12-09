import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderRingSvg } from "./render.js";
import { EMPTY_TITLE, ringViewModel } from "./view-model.js";
import { RingWidget } from "./widget.js";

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

describe("RingWidget render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).toContain("Ring");
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      models: [
        { title: "a", likes: 1 },
        { title: "b", likes: 1 },
      ],
    };
    const svg = await renderRingSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    const node = await fromJsx(
      createElement(RingWidget, ringViewModel(payload)),
    );
    expect(node).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty sentence when the field is omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { models: [{ title: "a" }] };
    expect(ringViewModel(payload)).toEqual({ empty: true, title: EMPTY_TITLE });
    const node = (await fromJsx(
      createElement(RingWidget, ringViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(EMPTY_TITLE);
    const svg = await renderRingSvg({ payload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
