import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Bullet } from "./Bullet.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Bullet.tsx"),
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

function bulletRow(node: TakumiNode): TakumiNode | undefined {
  return findNode(
    node,
    (candidate) =>
      candidate.style?.height === 12 &&
      candidate.style?.flexDirection === "row",
  );
}

describe("Bullet", () => {
  it("is a Takumi-safe bar plus a target mark, not a chart of rows", () => {
    expectTakumiSafe(SOURCE);
    expect(SOURCE).toContain("export type BulletProps");
    expect(SOURCE).toContain("export function Bullet");
    expect(SOURCE).toContain("target");
    expect(SOURCE).toContain("width: 2");
    expect(SOURCE).toContain('kind: "mark"');
    expect(SOURCE).not.toContain("items");
    expect(SOURCE).not.toContain("./Bar.js");
  });

  it("fromJsx places the target mark after the value without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Bullet, {
          value: 40,
          target: 70,
          max: 100,
          label: "score",
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["score", "40/70"]),
    );
    const row = bulletRow(node);
    expect(row?.children).toHaveLength(4);
    expect(row?.children?.map((child) => child.style?.flexGrow)).toEqual([
      40, 30, 0, 30,
    ]);
    expect(row?.children?.[0]?.style?.backgroundColor).toBe(DARK_THEME.accent);
    expect(row?.children?.[1]?.style?.backgroundColor).toBe(DARK_THEME.border);
    expect(row?.children?.[2]?.style).toMatchObject({
      width: 2,
      height: 12,
      backgroundColor: DARK_THEME.text,
    });
  });

  it("keeps the target mark when the value runs past it", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Bullet, { value: 80, target: 40, max: 100 }),
      ),
    )) as TakumiNode;
    const row = bulletRow(node);
    expect(row?.children?.map((child) => child.style?.flexGrow)).toEqual([
      40, 0, 40, 20,
    ]);
    expect(row?.children?.[1]?.style).toMatchObject({
      width: 2,
      height: 12,
      backgroundColor: DARK_THEME.text,
    });
    expect(row?.children?.[2]?.style?.backgroundColor).toBe(DARK_THEME.accent);
    expect(collectTexts(node)).toContain("80/40");
  });
});
