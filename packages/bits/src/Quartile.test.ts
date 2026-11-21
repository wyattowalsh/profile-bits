import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Quartile } from "./Quartile.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Quartile.tsx"),
  "utf8",
);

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

async function renderQuartile(
  props: {
    min: number;
    q1: number;
    median: number;
    q3: number;
    max: number;
  },
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Quartile, props)),
  )) as TakumiNode;
}

describe("Quartile", () => {
  it("is a Takumi-safe five-number strip", () => {
    expect(SOURCE).toContain("export function Quartile");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("median");
    expect(SOURCE).toContain('"min"');
    expect(SOURCE).toContain('"q1"');
    expect(SOURCE).toContain('"q3"');
    expect(SOURCE).toContain('"max"');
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

  it("fromJsx shows min q1 median q3 max on a strip", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderQuartile({
      min: 0,
      q1: 25,
      median: 50,
      q3: 75,
      max: 100,
    });
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual([
      "min",
      "0",
      "q1",
      "25",
      "median",
      "50",
      "q3",
      "75",
      "max",
      "100",
    ]);
    const strip = findNode(
      node,
      (candidate) =>
        candidate.style?.height === 8 &&
        candidate.style?.flexDirection === "row",
    );
    expect(strip?.children).toHaveLength(3);
    expect(strip?.children?.[0]?.style).toMatchObject({
      width: "25%",
      height: 2,
      backgroundColor: DARK_THEME.border,
    });
    expect(strip?.children?.[1]?.style).toMatchObject({
      width: "50%",
      height: 8,
      backgroundColor: DARK_THEME.accent,
    });
    expect(strip?.children?.[2]?.style).toMatchObject({
      width: "25%",
      height: 2,
      backgroundColor: DARK_THEME.border,
    });
    const median = findNode(node, (candidate) => candidate.text === "50");
    expect(median?.style?.color).toBe(DARK_THEME.accent);
    const q1 = findNode(node, (candidate) => candidate.text === "25");
    expect(q1?.style?.color).toBe(DARK_THEME.text);
  });

  it("draws a full box when the five numbers are equal", async () => {
    const node = await renderQuartile({
      min: 4,
      q1: 4,
      median: 4,
      q3: 4,
      max: 4,
    });
    const strip = findNode(
      node,
      (candidate) =>
        candidate.style?.height === 8 &&
        candidate.style?.flexDirection === "row",
    );
    expect(strip?.children?.map((part) => part.style?.width)).toEqual([
      "0%",
      "100%",
      "0%",
    ]);
    expect(collectTexts(node).filter((text) => text === "4")).toHaveLength(5);
  });

  it("reads the box and median from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderQuartile(
      { min: 0, q1: 1, median: 2, q3: 3, max: 4 },
      "light",
    );
    const strip = findNode(
      node,
      (candidate) =>
        candidate.style?.height === 8 &&
        candidate.style?.flexDirection === "row",
    );
    expect(strip?.children?.[1]?.style?.backgroundColor).toBe(
      LIGHT_THEME.accent,
    );
    const median = findNode(node, (candidate) => candidate.text === "2");
    expect(median?.style?.color).toBe(LIGHT_THEME.accent);
    expect(median?.style?.color).not.toBe(DARK_THEME.accent);
  });
});
