import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Histogram } from "./Histogram.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Histogram.tsx"),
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

describe("Histogram", () => {
  it("is a Takumi-safe row of count bins, not a sparkline or waffle", () => {
    expectTakumiSafe(SOURCE);
    expect(SOURCE).toContain("export type HistogramProps");
    expect(SOURCE).toContain("export function Histogram");
    expect(SOURCE).toContain("bins");
    expect(SOURCE).toContain("count");
    expect(SOURCE).not.toContain("gridTemplateColumns");
    expect(SOURCE).not.toContain("borderRadius: 999");
    expect(SOURCE).not.toContain("./Bar.js");
  });

  it("fromJsx sizes bin bars from counts without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Histogram, {
          bins: [
            { label: "low", count: 1 },
            { label: "high", count: 3 },
          ],
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(expect.arrayContaining(["low", "high"]));
    const plot = findNode(
      node,
      (candidate) =>
        candidate.style?.height === 32 &&
        candidate.style?.alignItems === "flex-end",
    );
    expect(plot?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      height: 32,
      gap: 4,
    });
    expect(plot?.children).toHaveLength(2);
    expect(plot?.children?.[0]?.style?.flexGrow).toBe(1);
    expect(plot?.children?.[0]?.children?.[0]?.style).toMatchObject({
      height: 11,
      backgroundColor: DARK_THEME.accent,
    });
    expect(plot?.children?.[1]?.children?.[0]?.style?.height).toBe(32);
  });
});
