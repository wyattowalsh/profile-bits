import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Ring } from "./Ring.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Ring.tsx"),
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

describe("Ring", () => {
  it("preserves a literal value and its ring size", async () => {
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Ring, { value: "12", size: 40 }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(["12"]);
    const outline = findNode(node, (item) => item.style?.borderRadius === 20);
    expect(outline?.style).toMatchObject({
      width: 40,
      height: 40,
      borderWidth: 2,
    });
  });

  it("is a Takumi-safe square circle with a percent label, not a width bar", () => {
    expectTakumiSafe(SOURCE);
    expect(SOURCE).toContain("export type RingProps");
    expect(SOURCE).toContain("export function Ring");
    expect(SOURCE).toContain("borderRadius: 999");
    expect(SOURCE).toContain("width: box");
    expect(SOURCE).toContain("height: box");
    expect(SOURCE).not.toContain("borderTopLeftRadius");
    expect(SOURCE).not.toContain("conic");
    expect(SOURCE).not.toMatch(/width:\s*`\$\{/);
  });

  it("fromJsx labels the percent inside a square circle without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Ring, { value: 72 }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toContain("72%");
    const ring = findNode(
      node,
      (candidate) =>
        candidate.style?.borderRadius === 999 && candidate.style?.width === 48,
    );
    expect(ring?.style).toMatchObject({
      width: 48,
      height: 48,
      borderRadius: 999,
      borderWidth: 4,
      borderColor: DARK_THEME.accent,
      backgroundColor: DARK_THEME.card,
    });
    expect(ring?.style?.width).toBe(ring?.style?.height);
    const percentBars = findAll(ring ?? node, (candidate) => {
      const width = candidate.style?.width;
      return typeof width === "string" && width.endsWith("%");
    });
    expect(percentBars).toHaveLength(0);
  });

  it("clamps the labeled percent to 0-100", async () => {
    expect(globalThis.document).toBeUndefined();
    const high = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Ring, { value: 150 }),
      ),
    )) as TakumiNode;
    const low = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Ring, { value: -4 }),
      ),
    )) as TakumiNode;
    expect(collectTexts(high)).toContain("100%");
    expect(collectTexts(low)).toContain("0%");
  });
});
