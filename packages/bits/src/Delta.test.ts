import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Delta, formatDelta } from "./Delta.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Delta.tsx"),
  "utf8",
);

const DELTA_UP = "\u25B2";
const DELTA_DOWN = "\u25BC";
const DELTA_FLAT = "\u2013";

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

async function renderDelta(
  value: number,
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Delta, { value })),
  )) as TakumiNode;
}

describe("Delta", () => {
  it("preserves the public signed one-decimal formatter", () => {
    expect(
      [
        0,
        -0,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        0.04,
        1.25,
        -1.25,
        1e21,
        -1e21,
      ].map(formatDelta),
    ).toEqual([
      "0",
      "0",
      "0",
      "0",
      "+0",
      "+1.3",
      "\u22121.3",
      "+1e+21",
      "\u22121e+21",
    ]);
  });

  it("keeps the component's full precision for existing callers", async () => {
    expect(collectTexts(await renderDelta(-1.25))).toEqual([
      DELTA_DOWN,
      "-1.25",
    ]);
  });

  it("is a Takumi-safe signed number with a text mark", () => {
    expect(SOURCE).toContain("export function Delta");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("\\u25B2");
    expect(SOURCE).toContain("\\u25BC");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("CARD_WIDTH");
    expect(SOURCE).not.toContain("react-icons");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table|<img/i);
    expect(SOURCE).not.toMatch(/=\s*\{undefined\}/);
    expect(SOURCE).not.toMatch(/children\?:/);
  });

  it("fromJsx shows an up mark and a plus for a positive value", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderDelta(12);
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual([DELTA_UP, "+12"]);
    const mark = findNode(node, (candidate) => candidate.text === DELTA_UP);
    const amount = findNode(node, (candidate) => candidate.text === "+12");
    expect(mark?.style?.color).toBe(DARK_THEME.accent);
    expect(amount?.style?.color).toBe(DARK_THEME.accent);
    expect(amount?.style).toMatchObject({
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 700,
    });
  });

  it("shows a down mark for a negative value and a flat mark for zero", async () => {
    const down = await renderDelta(-4);
    expect(collectTexts(down)).toEqual([DELTA_DOWN, "-4"]);
    const downMark = findNode(
      down,
      (candidate) => candidate.text === DELTA_DOWN,
    );
    expect(downMark?.style?.color).toBe(DARK_THEME.muted);

    const flat = await renderDelta(0);
    expect(collectTexts(flat)).toEqual([DELTA_FLAT, "0"]);
    const flatMark = findNode(
      flat,
      (candidate) => candidate.text === DELTA_FLAT,
    );
    expect(flatMark?.style?.color).toBe(DARK_THEME.text);

    const missing = await renderDelta(Number.NaN);
    expect(collectTexts(missing)).toEqual([DELTA_FLAT, "0"]);
  });

  it("reads the up color from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderDelta(1, "light");
    const amount = findNode(node, (candidate) => candidate.text === "+1");
    expect(amount?.style?.color).toBe(LIGHT_THEME.accent);
    expect(amount?.style?.color).not.toBe(DARK_THEME.accent);
    expect(collectTexts(node)[0]).toBe(DELTA_UP);
  });
});
