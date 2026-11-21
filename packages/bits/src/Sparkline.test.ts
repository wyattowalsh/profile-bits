import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Sparkline } from "./Sparkline.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Sparkline.tsx"),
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

describe("Sparkline", () => {
  it("uses an explicit bar width without changing the series values", async () => {
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Sparkline, {
          values: [0, 2, 4],
          height: 28,
          barWidth: 7,
        }),
      ),
    )) as TakumiNode;
    const plot = findNode(
      node,
      (item) => item.style?.alignItems === "flex-end",
    );
    expect(
      plot?.children?.map((item) => [item.style?.width, item.style?.height]),
    ).toEqual([
      [7, 0],
      [7, 14],
      [7, 28],
    ]);
  });

  it("is a Takumi-safe polyline of fixed bars, not a stretched area", () => {
    expectTakumiSafe(SOURCE);
    expect(SOURCE).toContain("export type SparklineProps");
    expect(SOURCE).toContain("export function Sparkline");
    expect(SOURCE).toContain('alignItems: "flex-end"');
    expect(SOURCE).toContain("const BAR_WIDTH = 4");
    expect(SOURCE).not.toContain("flexGrow");
    expect(SOURCE).not.toContain("borderRadius: 999");
    expect(SOURCE).not.toContain("./Bar.js");
  });

  it("fromJsx lays out a row of bars from a number array without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Sparkline, {
          values: [2, 8, 4],
          label: "commits",
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["commits", "4"]),
    );
    const plot = findNode(
      node,
      (candidate) =>
        candidate.style?.alignItems === "flex-end" &&
        candidate.style?.height === 28,
    );
    expect(plot?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      gap: 2,
      height: 28,
    });
    expect(plot?.children?.map((child) => child.style?.height)).toEqual([
      7, 28, 14,
    ]);
    expect(plot?.children?.[0]?.style).toMatchObject({
      width: 4,
      backgroundColor: DARK_THEME.accent,
      borderRadius: 1,
    });
  });
});
