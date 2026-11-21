import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Legend } from "./Legend.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Legend.tsx"),
  "utf8",
);

const SWATCH = "#1f6feb";

describe("Legend", () => {
  it("renders the upstream item labels with theme-derived swatches", async () => {
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Legend, { items: [{ label: "TS" }, { label: "Go" }] }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(["TS", "Go"]);
    for (const fill of [DARK_THEME.accent, DARK_THEME.muted]) {
      expect(
        findNode(
          node,
          (item) =>
            item.style?.width === 8 && item.style?.backgroundColor === fill,
        ),
      ).toBeDefined();
    }
  });

  it("fromJsx draws a swatch plus label without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Legend, { color: SWATCH, label: "TypeScript" }),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["TypeScript"]);
    const swatch = findNode(
      node,
      (candidate) =>
        candidate.style?.width === 8 && candidate.style?.height === 8,
    );
    const label = findNode(
      node,
      (candidate) => candidate.text === "TypeScript",
    );
    expect(swatch?.style).toMatchObject({
      width: 8,
      height: 8,
      borderRadius: 2,
      backgroundColor: SWATCH,
    });
    expect(swatch?.style?.borderRadius).not.toBe(4);
    expect(label?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 12,
      fontWeight: 400,
    });
  });

  it("uses theme accent when the swatch color is blank and light ink for the label", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Legend, { color: "   ", label: "Other" }),
      ),
    )) as TakumiNode;
    const swatch = findNode(
      node,
      (candidate) =>
        candidate.style?.width === 8 && candidate.style?.height === 8,
    );
    const label = findNode(node, (candidate) => candidate.text === "Other");
    expect(swatch?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
    expect(label?.style?.color).toBe(LIGHT_THEME.text);
  });

  it("stays Takumi-safe: div/span, no react-dom, document, or 480 card", () => {
    expect(SOURCE).toContain("export function Legend");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).toContain("backgroundColor: fill");
    expect(SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
  });
});
