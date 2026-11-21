import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { BarChart } from "./BarChart.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "BarChart.tsx"),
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

describe("BarChart", () => {
  it("is a Takumi-safe chart of several labeled bars, not a single Bar", () => {
    expectTakumiSafe(SOURCE);
    expect(SOURCE).toContain("export type BarChartProps");
    expect(SOURCE).toContain("export function BarChart");
    expect(SOURCE).toContain("items");
    expect(SOURCE).not.toContain("pct");
    expect(SOURCE).not.toContain("./Bar.js");
    expect(SOURCE).not.toContain("borderRadius: 999");
  });

  it("fromJsx scales several horizontal bars without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(BarChart, {
          max: 40,
          items: [
            { label: "Rust", value: 10 },
            { label: "Go", value: 20 },
          ],
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(expect.arrayContaining(["Rust", "Go"]));
    const fills = findAll(
      node,
      (candidate) =>
        candidate.style?.backgroundColor === DARK_THEME.accent &&
        candidate.style?.height === 6,
    );
    expect(fills.map((fill) => fill.style?.width)).toEqual(["25%", "50%"]);
    const tracks = findAll(
      node,
      (candidate) =>
        candidate.style?.backgroundColor === DARK_THEME.border &&
        candidate.style?.height === 6,
    );
    expect(tracks).toHaveLength(2);
    expect(tracks[0]?.style?.flexGrow).toBe(1);
  });
});
