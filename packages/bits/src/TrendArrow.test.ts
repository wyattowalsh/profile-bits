import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Theme } from "./Theme.js";
import { TrendArrow } from "./TrendArrow.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "TrendArrow.tsx"),
  "utf8",
);

const TREND_UP = "\u2191";
const TREND_DOWN = "\u2193";
const TREND_FLAT = "\u2192";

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

function findNode(
  node: TakumiNode,
  predicate: (candidate: TakumiNode) => boolean,
): TakumiNode | undefined {
  if (predicate(node)) {
    return node;
  }
  for (const child of node.children ?? []) {
    const found = findNode(child, predicate);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

async function renderTrend(
  sign: number,
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(TrendArrow, { sign })),
  )) as TakumiNode;
}

function arrow(node: TakumiNode, glyph: string): TakumiNode | undefined {
  return findNode(node, (candidate) => candidate.text === glyph);
}

describe("TrendArrow", () => {
  it("fromJsx draws a text arrow from the sign without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const up = await renderTrend(1);
    const down = await renderTrend(-2);
    const flat = await renderTrend(0);

    expect(up.type === "container" || up.type === "text").toBe(true);
    expect(collectTexts(up)).toContain(TREND_UP);
    expect(arrow(up, TREND_UP)?.style).toMatchObject({
      color: DARK_THEME.accent,
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 700,
      lineHeight: 1,
    });
    expect(collectTexts(down)).toContain(TREND_DOWN);
    expect(arrow(down, TREND_DOWN)?.style?.color).toBe(DARK_THEME.text);
    expect(collectTexts(flat)).toContain(TREND_FLAT);
    expect(arrow(flat, TREND_FLAT)?.style?.color).toBe(DARK_THEME.muted);
    expect(arrow(up, TREND_UP)?.style?.boxShadow).toBeUndefined();
  });

  it("treats magnitude, zero, and non-finite signs as direction only", async () => {
    expect(collectTexts(await renderTrend(12))).toContain(TREND_UP);
    expect(collectTexts(await renderTrend(-0.4))).toContain(TREND_DOWN);
    expect(collectTexts(await renderTrend(0))).toContain(TREND_FLAT);
    expect(collectTexts(await renderTrend(Number.NaN))).toContain(TREND_FLAT);
    expect(collectTexts(await renderTrend(Number.POSITIVE_INFINITY))).toContain(
      TREND_FLAT,
    );
  });

  it("reads arrow ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderTrend(1, "light");
    expect(arrow(node, TREND_UP)?.style?.color).toBe(LIGHT_THEME.accent);
    expect(arrow(node, TREND_UP)?.style?.fontFamily).toBe(LIGHT_THEME.font);
  });

  it("stays Takumi-safe: span plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function TrendArrow");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).toContain("sign");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
    expect(SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(SOURCE).not.toMatch(/(?:^|[^!=<>])=\s*undefined\b/);
  });
});
