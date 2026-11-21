import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { StackedBar } from "./StackedBar.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "StackedBar.tsx"),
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

describe("StackedBar", () => {
  it("is one Takumi-safe bar split into parts, not a multi-row chart", () => {
    expectTakumiSafe(SOURCE);
    expect(SOURCE).toContain("export type StackedBarProps");
    expect(SOURCE).toContain("export function StackedBar");
    expect(SOURCE).toContain("parts");
    expect(SOURCE).not.toContain("items");
    expect(SOURCE).not.toContain("./Bar.js");
    expect(SOURCE).not.toContain("borderRadius: 999");
  });

  it("fromJsx splits one bar into proportional parts without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(StackedBar, {
          parts: [
            { label: "css", value: 1 },
            { label: "rust", value: 3 },
          ],
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(expect.arrayContaining(["css", "rust"]));
    const track = findNode(
      node,
      (candidate) =>
        candidate.style?.height === 8 &&
        candidate.style?.flexDirection === "row",
    );
    expect(track?.style).toMatchObject({
      display: "flex",
      width: "100%",
      height: 8,
      backgroundColor: DARK_THEME.border,
      borderRadius: 3,
    });
    expect(track?.children).toHaveLength(2);
    expect(track?.children?.[0]?.style).toMatchObject({
      flexGrow: 1,
      backgroundColor: DARK_THEME.accent,
    });
    expect(track?.children?.[1]?.style).toMatchObject({
      flexGrow: 3,
      backgroundColor: DARK_THEME.muted,
    });
  });
});
