import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Fraction } from "./Fraction.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Fraction.tsx"),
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

async function renderFraction(
  n: number,
  d: number,
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Fraction, { n, d })),
  )) as TakumiNode;
}

describe("Fraction", () => {
  it("fromJsx shows n and d as a fraction without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderFraction(3, 4);

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toContain("3/4");
    const label = findNode(node, (candidate) => candidate.text === "3/4");
    expect(label?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 600,
    });
    expect(label?.style?.boxShadow).toBeUndefined();
  });

  it("keeps non-integers and replaces a non-finite part", async () => {
    expect(collectTexts(await renderFraction(1.5, 2))).toContain("1.5/2");
    expect(collectTexts(await renderFraction(0, 1))).toContain("0/1");
    expect(collectTexts(await renderFraction(Number.NaN, 4))).toContain(
      "\u2014/4",
    );
    expect(
      collectTexts(await renderFraction(3, Number.POSITIVE_INFINITY)),
    ).toContain("3/\u2014");
  });

  it("reads fraction ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderFraction(1, 2, "light");
    const label = findNode(node, (candidate) => candidate.text === "1/2");
    expect(label?.style?.color).toBe(LIGHT_THEME.text);
    expect(label?.style?.fontFamily).toBe(LIGHT_THEME.font);
  });

  it("stays Takumi-safe: span plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function Fraction");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("readonly n: number");
    expect(SOURCE).toContain("readonly d: number");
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
