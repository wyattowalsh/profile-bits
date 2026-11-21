import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { readableInk } from "@profile-bits/themes";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Calendar } from "./Calendar.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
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

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Calendar.tsx"),
  "utf8",
);

const DAYS = [{ n: 10 }, { n: 11, count: 0 }, { n: 12, count: 4 }] as const;

describe("Calendar", () => {
  it("fromJsx lays out a labeled month grid of day numbers without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Calendar, {
          monthLabel: "March 2026",
          days: DAYS,
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["March 2026", "10", "11", "12"]),
    );
    expect(collectTexts(node)).not.toContain("4");

    const grid = findNode(
      node,
      (candidate) => candidate.style?.display === "grid",
    );
    expect(grid?.style).toMatchObject({
      display: "grid",
      width: "100%",
      gridTemplateColumns: "repeat(7, 1fr)",
      gap: 4,
    });
    expect(grid?.style?.gridTemplateColumns).not.toBe("repeat(8, 1fr)");
    expect(collectTexts(grid ?? node)).toEqual(["10", "11", "12"]);

    const label = findNode(
      node,
      (candidate) => candidate.text === "March 2026",
    );
    expect(label?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 600,
    });
  });

  it("tints days that have a positive count and leaves missing counts quiet", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Calendar, {
          monthLabel: "March 2026",
          days: DAYS,
        }),
      ),
    )) as TakumiNode;

    const cold = findNode(node, (candidate) => candidate.text === "10");
    const zero = findNode(node, (candidate) => candidate.text === "11");
    const hot = findNode(node, (candidate) => candidate.text === "12");
    expect(cold?.style).toMatchObject({
      backgroundColor: DARK_THEME.card,
      color: DARK_THEME.text,
      height: 22,
    });
    expect(zero?.style?.backgroundColor).toBe(DARK_THEME.card);
    expect(hot?.style).toMatchObject({
      backgroundColor: DARK_THEME.accent,
      color: readableInk(DARK_THEME.accent),
      height: 22,
    });
    expect(hot?.style?.backgroundColor).not.toBe(DARK_THEME.card);
  });

  it("reads month and day ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Calendar, {
          monthLabel: "March 2026",
          days: [{ n: 12, count: 4 }],
        }),
      ),
    )) as TakumiNode;

    const label = findNode(
      node,
      (candidate) => candidate.text === "March 2026",
    );
    const hot = findNode(node, (candidate) => candidate.text === "12");
    expect(label?.style?.color).toBe(LIGHT_THEME.text);
    expect(hot?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
    expect(hot?.style?.color).toBe(readableInk(LIGHT_THEME.accent));
    expect(hot?.style?.backgroundColor).not.toBe(DARK_THEME.accent);
  });

  it("is a month grid of day numbers, not Heatmap intensity cells or Board squares", () => {
    expect(SOURCE).toContain("export function Calendar");
    expect(SOURCE).toContain("monthLabel");
    expect(SOURCE).toContain('display: "grid"');
    expect(SOURCE).toContain("gridTemplateColumns");
    expect(SOURCE).not.toMatch(/Heatmap|Board|intensity|weeks/);
    expect(SOURCE).not.toContain("repeat(8");
    expect(SOURCE).not.toContain("\\u2588");
    expect(SOURCE).not.toMatch(/children\?:/);
  });

  it("stays Takumi-safe: div plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
    expect(SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(SOURCE).not.toMatch(/:\s*undefined\b/);
    expect(SOURCE).not.toMatch(/(?<![!=])=\s*undefined\b/);
  });
});
