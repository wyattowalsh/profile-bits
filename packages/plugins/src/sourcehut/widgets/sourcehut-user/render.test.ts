import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderSourcehutUserSvg } from "./render.js";
import { NO_USER, sourcehutUserViewModel } from "./view-model.js";
import { SourcehutUserWidget } from "./widget.js";

const WIDGET_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "widget.tsx"),
  "utf8",
);
const VIEW_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "view-model.ts"),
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

describe("sourcehut-user render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("<Theme");
    expect(WIDGET_SOURCE).toContain("<Frame>");
    expect(WIDGET_SOURCE).toContain("Stat");
    expect(VIEW_SOURCE).toContain("sourcehut/payload.ts");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      user: { username: "ddevault", canonicalName: "~ddevault" },
    };
    const node = (await fromJsx(
      createElement(SourcehutUserWidget, sourcehutUserViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["User", "~ddevault"]),
    );
    const svg = await renderSourcehutUserSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty sentence when the user is omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(SourcehutUserWidget, sourcehutUserViewModel({ repos: [] })),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_USER);
    const svg = await renderSourcehutUserSvg({ payload: {} });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
