import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { PercentLabel, type PercentLabelProps } from "./PercentLabel.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "PercentLabel.tsx"),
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

function percentProps(value: number, digits?: number): PercentLabelProps {
  if (digits === undefined) {
    return { value };
  }
  return { value, digits };
}

async function renderPercent(
  value: number,
  theme: "dark" | "light" = "dark",
  digits?: number,
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(
      Theme,
      { theme },
      createElement(PercentLabel, percentProps(value, digits)),
    ),
  )) as TakumiNode;
}

describe("PercentLabel", () => {
  it("fromJsx formats a percent label without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderPercent(64.8);

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toContain("64.8%");
    const label = findNode(node, (candidate) => candidate.text === "64.8%");
    expect(label?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 600,
    });
    expect(label?.style?.boxShadow).toBeUndefined();
  });

  it("rounds to the requested digits and drops a trailing zero", async () => {
    expect(collectTexts(await renderPercent(50))).toContain("50%");
    expect(collectTexts(await renderPercent(64.84))).toContain("64.8%");
    expect(collectTexts(await renderPercent(64.86))).toContain("64.9%");
    expect(collectTexts(await renderPercent(64.8, "dark", 0))).toContain("65%");
    expect(collectTexts(await renderPercent(64.86, "dark", 2))).toContain(
      "64.86%",
    );
    expect(collectTexts(await renderPercent(Number.NaN))).toContain("\u2014");
  });

  it("reads percent ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderPercent(12, "light");
    const label = findNode(node, (candidate) => candidate.text === "12%");
    expect(label?.style?.color).toBe(LIGHT_THEME.text);
    expect(label?.style?.fontFamily).toBe(LIGHT_THEME.font);
  });

  it("stays Takumi-safe: span plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function PercentLabel");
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
