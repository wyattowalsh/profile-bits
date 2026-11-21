import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Area } from "./Area.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Area.tsx"),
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

describe("Area", () => {
  it("is a Takumi-safe filled series of stacked proportional columns", () => {
    expectTakumiSafe(SOURCE);
    expect(SOURCE).toContain("export type AreaProps");
    expect(SOURCE).toContain("export function Area");
    expect(SOURCE).toContain("flexGrow");
    expect(SOURCE).toContain('alignItems: "stretch"');
    expect(SOURCE).not.toContain("borderRadius: 999");
    expect(SOURCE).not.toContain("BAR_WIDTH");
    expect(SOURCE).not.toContain("./Bar.js");
  });

  it("fromJsx stacks empty and filled divs from a number array without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Area, { values: [0, 2, 4], label: "traffic" }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["traffic", "6"]),
    );
    const plot = findNode(
      node,
      (candidate) =>
        candidate.style?.alignItems === "stretch" &&
        candidate.style?.height === 36,
    );
    expect(plot?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      height: 36,
    });
    expect(plot?.children).toHaveLength(3);
    const stacks = plot?.children?.map((column) =>
      column.children?.map((part) => part.style?.flexGrow),
    );
    expect(stacks).toEqual([
      [4, 0],
      [2, 2],
      [0, 4],
    ]);
    expect(plot?.children?.[0]?.children?.[0]?.style?.backgroundColor).toBe(
      DARK_THEME.border,
    );
    expect(plot?.children?.[2]?.children?.[1]?.style?.backgroundColor).toBe(
      DARK_THEME.accent,
    );
  });
});
