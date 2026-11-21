import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Slope, type SlopeEnd } from "./Slope.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Slope.tsx"),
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

async function renderSlope(
  from: SlopeEnd,
  to: SlopeEnd,
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Slope, { from, to })),
  )) as TakumiNode;
}

describe("Slope", () => {
  it("is two columns and a bar, Takumi-safe, without a card size", () => {
    expect(SOURCE).toContain("export function Slope");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain('gridTemplateColumns: "auto 1fr auto"');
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

  it("fromJsx connects two value columns with a rising bar", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderSlope(
      { label: "Jan", value: 2 },
      { label: "Feb", value: 9 },
    );
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["Jan", "2", "Feb", "9"]);
    const grid = findNode(
      node,
      (candidate) => candidate.style?.gridTemplateColumns === "auto 1fr auto",
    );
    expect(grid?.style).toMatchObject({
      display: "grid",
      width: "100%",
      alignItems: "center",
      gap: 8,
    });
    expect(grid?.children).toHaveLength(3);
    expect(grid?.children?.[0]?.style?.flexDirection).toBe("column");
    expect(grid?.children?.[1]?.style).toMatchObject({
      height: 4,
      width: "100%",
      backgroundColor: DARK_THEME.accent,
      borderRadius: 2,
    });
    expect(grid?.children?.[2]?.style?.flexDirection).toBe("column");
    const label = findNode(node, (candidate) => candidate.text === "Jan");
    expect(label?.style?.color).toBe(DARK_THEME.muted);
    const value = findNode(node, (candidate) => candidate.text === "2");
    expect(value?.style?.color).toBe(DARK_THEME.text);
  });

  it("paints a falling link with muted and renders non-finite values as 0", async () => {
    const falling = await renderSlope(
      { label: "Start", value: 9 },
      { label: "End", value: 2 },
    );
    const fallingGrid = findNode(
      falling,
      (candidate) => candidate.style?.gridTemplateColumns === "auto 1fr auto",
    );
    expect(fallingGrid?.children?.[1]?.style?.backgroundColor).toBe(
      DARK_THEME.muted,
    );

    const missing = await renderSlope(
      { label: "From", value: Number.NaN },
      { label: "To", value: 3 },
    );
    expect(collectTexts(missing)).toEqual(["From", "0", "To", "3"]);
    const missingGrid = findNode(
      missing,
      (candidate) => candidate.style?.gridTemplateColumns === "auto 1fr auto",
    );
    expect(missingGrid?.children?.[1]?.style?.backgroundColor).toBe(
      DARK_THEME.accent,
    );
  });

  it("reads column and link colors from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderSlope(
      { label: "A", value: 1 },
      { label: "B", value: 4 },
      "light",
    );
    const grid = findNode(
      node,
      (candidate) => candidate.style?.gridTemplateColumns === "auto 1fr auto",
    );
    expect(grid?.children?.[1]?.style?.backgroundColor).toBe(
      LIGHT_THEME.accent,
    );
    expect(grid?.children?.[1]?.style?.backgroundColor).not.toBe(
      DARK_THEME.accent,
    );
    const label = findNode(node, (candidate) => candidate.text === "A");
    expect(label?.style?.color).toBe(LIGHT_THEME.muted);
  });
});
