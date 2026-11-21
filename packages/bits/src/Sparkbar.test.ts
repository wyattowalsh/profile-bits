import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Sparkbar } from "./Sparkbar.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Sparkbar.tsx"),
  "utf8",
);

const SPARK_MARK = "\u2588";
const SPARK_WIDTH = 3;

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

function bars(node: TakumiNode): TakumiNode[] {
  return findAll(node, (candidate) => candidate.style?.width === SPARK_WIDTH);
}

async function renderSpark(
  values: readonly number[],
  theme: "dark" | "light" = "dark",
  extra?: { height?: number; gap?: number },
): Promise<TakumiNode> {
  const props = extra === undefined ? { values } : { values, ...extra };
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Sparkbar, props)),
  )) as TakumiNode;
}

describe("Sparkbar", () => {
  it("is a Takumi-safe row of thin bars", () => {
    expect(SOURCE).toContain("export function Sparkbar");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("values");
    expect(SOURCE).toContain('alignItems: "flex-end"');
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("CARD_WIDTH");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table|<img/i);
    expect(SOURCE).not.toMatch(/=\s*\{undefined\}/);
    expect(SOURCE).not.toMatch(/children\?:/);
  });

  it("fromJsx scales a row of thin bars from the numbers", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderSpark([1, 2, 4]);
    expect(node.type === "container" || node.type === "text").toBe(true);
    const row = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" &&
        candidate.style?.alignItems === "flex-end",
    );
    expect(row?.style).toMatchObject({
      display: "flex",
      gap: 2,
      height: 24,
      width: "100%",
    });
    const drawn = bars(node);
    expect(drawn).toHaveLength(3);
    expect(drawn.map((bar) => bar.style?.height)).toEqual([6, 12, 24]);
    expect(drawn[0]?.style).toMatchObject({
      width: SPARK_WIDTH,
      backgroundColor: DARK_THEME.accent,
      borderRadius: 1,
    });
    expect(
      collectTexts(node).filter((text) => text === SPARK_MARK),
    ).toHaveLength(3);
  });

  it("keeps non-positive values at a 1px bar and honors height and gap", async () => {
    const node = await renderSpark([0, -2, 5], "dark", { height: 10, gap: 5 });
    const row = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" && candidate.style?.gap === 5,
    );
    expect(row?.style?.height).toBe(10);
    expect(bars(node).map((bar) => bar.style?.height)).toEqual([1, 1, 10]);
  });

  it("reads bar color from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderSpark([3], "light");
    expect(bars(node)[0]?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
    expect(bars(node)[0]?.style?.color).toBe(LIGHT_THEME.accent);
    expect(bars(node)[0]?.style?.backgroundColor).not.toBe(DARK_THEME.accent);
  });
});
