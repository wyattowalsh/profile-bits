import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { parseHex } from "@profile-bits/themes";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { HeatStrip } from "./HeatStrip.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "HeatStrip.tsx"),
  "utf8",
);

const CELL_MARK = "\u2588";

function toHexByte(value: number): string {
  return value.toString(16).padStart(2, "0");
}

function mixHex(from: string, to: string, t: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  const u = Math.max(0, Math.min(1, t));
  const mix = (x: number, y: number) => Math.round(x + (y - x) * u);
  return `#${toHexByte(mix(a.r, b.r))}${toHexByte(mix(a.g, b.g))}${toHexByte(mix(a.b, b.b))}`;
}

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

function cells(node: TakumiNode, size: number): TakumiNode[] {
  return findAll(
    node,
    (candidate) =>
      candidate.style?.width === size &&
      candidate.style?.height === size &&
      typeof candidate.style?.backgroundColor === "string",
  );
}

async function renderStrip(
  counts: readonly number[],
  theme: "dark" | "light" = "dark",
  extra?: { cellSize?: number; gap?: number; maxCount?: number },
): Promise<TakumiNode> {
  const props =
    extra === undefined
      ? { counts }
      : {
          counts,
          cellSize: extra.cellSize,
          gap: extra.gap,
          maxCount: extra.maxCount,
        };
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(HeatStrip, props)),
  )) as TakumiNode;
}

describe("HeatStrip", () => {
  it("is one Takumi-safe row of count cells, not a week heatmap", () => {
    expect(SOURCE).toContain("export function HeatStrip");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("counts");
    expect(SOURCE).toContain('flexDirection: "row"');
    expect(SOURCE).not.toContain("Heatmap");
    expect(SOURCE).not.toMatch(/week|weekday/i);
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("CARD_WIDTH");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table|<img/i);
    expect(SOURCE).not.toMatch(/=\s*\{undefined\}/);
    expect(SOURCE).not.toMatch(/children\?:/);
  });

  it("fromJsx renders one row of cells from counts", async () => {
    expect(globalThis.document).toBeUndefined();
    const counts = [0, 5, 10, 2];
    const node = await renderStrip(counts);
    expect(node.type === "container" || node.type === "text").toBe(true);
    const row = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" && candidate.style?.gap === 2,
    );
    expect(row?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      width: "100%",
    });
    expect(
      findAll(node, (candidate) => candidate.style?.flexDirection === "column"),
    ).toHaveLength(0);
    const drawn = cells(node, 10);
    expect(drawn).toHaveLength(counts.length);
    expect(drawn).not.toHaveLength(7);
    expect(
      collectTexts(node).filter((text) => text === CELL_MARK),
    ).toHaveLength(counts.length);
    expect(drawn[0]?.style).toMatchObject({
      width: 10,
      height: 10,
      borderRadius: 2,
    });
  });

  it("fills cells from theme border to accent", async () => {
    const node = await renderStrip([0, 5, 10]);
    const drawn = cells(node, 10);
    const empty = DARK_THEME.border;
    const fill = DARK_THEME.accent;
    expect(drawn[0]?.style?.backgroundColor).toBe(mixHex(empty, fill, 0));
    expect(drawn[0]?.style?.backgroundColor).toBe(empty);
    expect(drawn[1]?.style?.backgroundColor).toBe(mixHex(empty, fill, 0.5));
    expect(drawn[2]?.style?.backgroundColor).toBe(fill);
    expect(drawn[1]?.style?.backgroundColor).not.toBe(empty);
    expect(drawn[1]?.style?.backgroundColor).not.toBe(fill);
    expect(drawn[0]?.style?.color).toBe(empty);
    expect(drawn[2]?.style?.color).toBe(fill);
    expect(drawn.map((cell) => cell.style?.backgroundColor)).not.toContain(
      "#9be9a8",
    );
  });

  it("reads empty and hot fills from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderStrip([0, 4], "light");
    const drawn = cells(node, 10);
    expect(drawn[0]?.style?.backgroundColor).toBe(LIGHT_THEME.border);
    expect(drawn[1]?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
    expect(drawn[0]?.style?.backgroundColor).not.toBe(DARK_THEME.border);
  });

  it("honors cellSize, gap, and an explicit maxCount scale", async () => {
    const node = await renderStrip([5], "dark", {
      cellSize: 8,
      gap: 3,
      maxCount: 10,
    });
    const row = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" && candidate.style?.gap === 3,
    );
    expect(row).toBeDefined();
    const drawn = cells(node, 8);
    expect(drawn).toHaveLength(1);
    expect(drawn[0]?.style?.backgroundColor).toBe(
      mixHex(DARK_THEME.border, DARK_THEME.accent, 0.5),
    );
    expect(drawn[0]?.style?.backgroundColor).not.toBe(DARK_THEME.accent);
  });
});
