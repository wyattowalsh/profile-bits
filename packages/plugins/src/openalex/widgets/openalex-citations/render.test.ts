import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderCitationsSvg } from "./render.js";
import { citationsViewModel, NO_CITATIONS } from "./view-model.js";
import { CitationsWidget } from "./widget.js";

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

const PAYLOAD = {
  author: { id: "A1", displayName: "Ada", worksCount: 0, citedByCount: 4 },
};

describe("openalex-citations render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Delta");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(CitationsWidget, citationsViewModel(PAYLOAD)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(expect.arrayContaining(["+4"]));
    const svg = await renderCitationsSvg({ payload: PAYLOAD, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty sentence when the field is omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(
        CitationsWidget,
        citationsViewModel({ author: { id: "A1" } }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_CITATIONS);
    const svg = await renderCitationsSvg({ payload: { author: { id: "A1" } } });
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
