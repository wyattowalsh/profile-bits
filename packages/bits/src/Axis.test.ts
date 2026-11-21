import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Axis } from "./Axis.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Axis.tsx"),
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

async function renderAxis(
  ticks: readonly string[],
  theme: "dark" | "light" = "dark",
  gap?: number,
): Promise<TakumiNode> {
  const props = gap === undefined ? { ticks } : { ticks, gap };
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Axis, props)),
  )) as TakumiNode;
}

describe("Axis", () => {
  it("is a Takumi-safe row of tick labels", () => {
    expect(SOURCE).toContain("export function Axis");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("ticks");
    expect(SOURCE).toContain('justifyContent: "space-between"');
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

  it("fromJsx lays tick labels along a baseline", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderAxis(["0", "25", "50", "100"]);
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["0", "25", "50", "100"]);
    const line = findNode(
      node,
      (candidate) =>
        candidate.style?.height === 1 && candidate.style?.width === "100%",
    );
    expect(line?.style?.backgroundColor).toBe(DARK_THEME.border);
    const row = findNode(
      node,
      (candidate) => candidate.style?.justifyContent === "space-between",
    );
    expect(row?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      gap: 8,
      width: "100%",
    });
    const tick = findNode(node, (candidate) => candidate.text === "50");
    expect(tick?.style).toMatchObject({
      color: DARK_THEME.muted,
      fontFamily: DARK_THEME.font,
      fontSize: 10,
      fontWeight: 400,
    });
  });

  it("honors a custom tick gap", async () => {
    const node = await renderAxis(["Mon", "Wed", "Fri"], "dark", 12);
    const row = findNode(
      node,
      (candidate) => candidate.style?.justifyContent === "space-between",
    );
    expect(row?.style?.gap).toBe(12);
    expect(collectTexts(node)).toEqual(["Mon", "Wed", "Fri"]);
  });

  it("reads tick color from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderAxis(["0", "100"], "light");
    const tick = findNode(node, (candidate) => candidate.text === "0");
    const line = findNode(node, (candidate) => candidate.style?.height === 1);
    expect(tick?.style?.color).toBe(LIGHT_THEME.muted);
    expect(line?.style?.backgroundColor).toBe(LIGHT_THEME.border);
    expect(tick?.style?.color).not.toBe(DARK_THEME.muted);
  });
});
