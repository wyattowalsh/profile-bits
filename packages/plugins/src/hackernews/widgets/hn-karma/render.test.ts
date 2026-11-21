import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderKarmaSvg } from "./render.js";
import { karmaViewModel, NO_KARMA } from "./view-model.js";
import { KarmaWidget } from "./widget.js";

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

describe("hn-karma render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Stat");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { user: { id: "pg", karma: 0 }, stories: [] };
    const node = (await fromJsx(
      createElement(KarmaWidget, {
        empty: false,
        title: "",
        user: "pg",
        karma: 0,
      }),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Karma", "0", "pg"]),
    );
    const svg = await renderKarmaSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when karma is omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { user: { id: "pg" } };
    const node = (await fromJsx(
      createElement(KarmaWidget, karmaViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_KARMA);
    const svg = await renderKarmaSvg({ payload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
