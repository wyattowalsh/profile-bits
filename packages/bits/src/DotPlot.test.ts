import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { DotPlot } from "./DotPlot.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "DotPlot.tsx"),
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

function dotsIn(node: TakumiNode): TakumiNode[] {
  return findAll(
    node,
    (candidate) =>
      candidate.style?.borderRadius === 999 && candidate.style?.width === 6,
  );
}

describe("DotPlot", () => {
  it("is Takumi-safe points on one axis, not a waffle grid", () => {
    expectTakumiSafe(SOURCE);
    expect(SOURCE).toContain("export type DotPlotProps");
    expect(SOURCE).toContain("export function DotPlot");
    expect(SOURCE).toContain("borderRadius: 999");
    expect(SOURCE).not.toContain("gridTemplateColumns");
    expect(SOURCE).not.toContain("./Bar.js");
  });

  it("fromJsx spaces points by value without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(DotPlot, {
          values: [0, 25, 100],
          label: "samples",
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["samples", "3"]),
    );
    const row = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" &&
        candidate.style?.height === 16,
    );
    expect(row?.children?.map((child) => child.style?.flexGrow)).toEqual([
      0, 25, 75,
    ]);
    const dots = dotsIn(node);
    expect(dots).toHaveLength(3);
    expect(dots[0]?.style?.backgroundColor).toBe(DARK_THEME.accent);
  });

  it("clusters equal values at one position on the axis", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(DotPlot, { values: [4, 4] }),
      ),
    )) as TakumiNode;
    const row = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" &&
        candidate.style?.height === 16,
    );
    expect(row?.children).toHaveLength(4);
    expect(row?.children?.[0]?.style?.flexGrow).toBe(1);
    expect(row?.children?.[3]?.style?.flexGrow).toBe(1);
    expect(dotsIn(node)).toHaveLength(2);
    expect(collectTexts(node)).toContain("2");
  });
});
