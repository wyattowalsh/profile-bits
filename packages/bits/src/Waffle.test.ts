import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Theme } from "./Theme.js";
import { WAFFLE_CELLS, WAFFLE_COLUMNS, Waffle } from "./Waffle.js";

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

function findAll(
  node: TakumiNode,
  predicate: (candidate: TakumiNode) => boolean,
): TakumiNode[] {
  const matches: TakumiNode[] = [];
  if (predicate(node)) {
    matches.push(node);
  }
  for (const child of node.children ?? []) {
    matches.push(...findAll(child, predicate));
  }
  return matches;
}

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Waffle.tsx"),
  "utf8",
);

function expectTakumiSafe(source: string): void {
  expect(source).toContain("<div");
  expect(source).toContain("tw=");
  expect(source).toContain("style={{");
  expect(source).toContain("useBitTheme");
  expect(source).not.toContain("react-dom");
  expect(source).not.toContain("useEffect");
  expect(source).not.toContain("createPortal");
  expect(source).not.toContain("document");
  expect(source).not.toMatch(/\bfetch\b/);
  expect(source).not.toMatch(/<img|<canvas|<svg|<table/i);
  expect(source).not.toContain("480");
  expect(source).not.toContain("160");
  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  expect(source).not.toMatch(/children\?:/);
  expect(source).not.toMatch(/(?<![!=<>])=\s*undefined\b/);
  expect(source).not.toMatch(/:\s*undefined\b/);
}

function cellsIn(node: TakumiNode): TakumiNode[] {
  return findAll(
    node,
    (candidate) =>
      candidate.style?.width === 8 && candidate.style?.height === 8,
  );
}

describe("Waffle", () => {
  it("is a Takumi-safe 10 by 10 cell grid, not an 8 by 8 board", () => {
    expectTakumiSafe(SOURCE);
    expect(SOURCE).toContain("export type WaffleProps");
    expect(SOURCE).toContain("export function Waffle");
    expect(SOURCE).toContain("gridTemplateColumns");
    expect(SOURCE).not.toContain("borderRadius: 999");
    expect(SOURCE).not.toContain("repeat(8");
    expect(WAFFLE_COLUMNS).toBe(10);
    expect(WAFFLE_CELLS).toBe(100);
  });

  it("fromJsx fills a 10 by 10 grid from the filled count without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Waffle, { filled: 7 }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toContain("7");
    const grid = findNode(
      node,
      (candidate) => candidate.style?.display === "grid",
    );
    expect(grid?.style).toMatchObject({
      display: "grid",
      width: "100%",
      gridTemplateColumns: "repeat(10, 1fr)",
      gap: 2,
    });
    const cells = cellsIn(node);
    expect(cells).toHaveLength(WAFFLE_CELLS);
    expect(cells[0]?.style?.backgroundColor).toBe(DARK_THEME.accent);
    expect(cells[6]?.style?.backgroundColor).toBe(DARK_THEME.accent);
    expect(cells[7]?.style?.backgroundColor).toBe(DARK_THEME.border);
    expect(cells[99]?.style?.backgroundColor).toBe(DARK_THEME.border);
    expect(cells[0]?.style?.borderRadius).toBe(1);
  });

  it("clamps the filled count to the 100 cells", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Waffle, { filled: 140 }),
      ),
    )) as TakumiNode;
    const cells = cellsIn(node);
    expect(cells).toHaveLength(WAFFLE_CELLS);
    expect(
      cells.filter((cell) => cell.style?.backgroundColor === DARK_THEME.accent),
    ).toHaveLength(WAFFLE_CELLS);
    expect(collectTexts(node)).toContain("100");
  });
});
