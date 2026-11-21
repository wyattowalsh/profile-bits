import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Rank } from "./Rank.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Rank.tsx"),
  "utf8",
);

const ORDINALS: ReadonlyArray<readonly [number, string]> = [
  [0, "0th"],
  [1, "1st"],
  [2, "2nd"],
  [3, "3rd"],
  [4, "4th"],
  [11, "11th"],
  [12, "12th"],
  [13, "13th"],
  [21, "21st"],
  [22, "22nd"],
  [23, "23rd"],
  [101, "101st"],
  [111, "111th"],
  [113, "113th"],
  [-1, "-1st"],
];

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

async function renderRank(
  rank: number,
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Rank, { rank })),
  )) as TakumiNode;
}

describe("Rank", () => {
  it("fromJsx renders an ordinal title string without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderRank(1);

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toContain("1st");
    const title = findNode(node, (candidate) => candidate.text === "1st");
    expect(title?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 600,
    });
    expect(title?.style?.boxShadow).toBeUndefined();
  });

  it("uses English ordinal suffixes, including the teen exceptions", async () => {
    for (const [rank, title] of ORDINALS) {
      expect(collectTexts(await renderRank(rank))).toContain(title);
    }
    expect(collectTexts(await renderRank(2.9))).toContain("2nd");
    expect(collectTexts(await renderRank(Number.NaN))).toContain("\u2014");
  });

  it("reads title ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderRank(3, "light");
    const title = findNode(node, (candidate) => candidate.text === "3rd");
    expect(title?.style?.color).toBe(LIGHT_THEME.text);
    expect(title?.style?.fontFamily).toBe(LIGHT_THEME.font);
  });

  it("stays Takumi-safe: span plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function Rank");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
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
