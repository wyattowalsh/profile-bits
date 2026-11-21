import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Gauge } from "./Gauge.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Gauge.tsx"),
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

function gaugeBox(node: TakumiNode): TakumiNode | undefined {
  return findNode(
    node,
    (candidate) => candidate.style?.borderTopLeftRadius === 32,
  );
}

describe("Gauge", () => {
  it("is a Takumi-safe thick semicircle box, not a full ring", () => {
    expectTakumiSafe(SOURCE);
    expect(SOURCE).toContain("export type GaugeProps");
    expect(SOURCE).toContain("export function Gauge");
    expect(SOURCE).toContain("borderTopLeftRadius");
    expect(SOURCE).toContain("borderBottomWidth: 0");
    expect(SOURCE).not.toContain("borderRadius: 999");
    expect(SOURCE).not.toContain("conic");
    expect(SOURCE).not.toContain("gridTemplateColumns");
  });

  it("fromJsx draws a half-height bordered box and the percent without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Gauge, { value: 40, label: "load" }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(expect.arrayContaining(["load", "40%"]));
    const gauge = gaugeBox(node);
    expect(gauge?.style).toMatchObject({
      width: 64,
      height: 32,
      borderTopWidth: 6,
      borderLeftWidth: 6,
      borderRightWidth: 6,
      borderBottomWidth: 0,
      borderTopColor: DARK_THEME.accent,
      borderLeftColor: DARK_THEME.border,
      borderRightColor: DARK_THEME.border,
      borderTopLeftRadius: 32,
      borderTopRightRadius: 32,
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      backgroundColor: DARK_THEME.card,
    });
    expect(gauge?.style?.width).not.toBe(gauge?.style?.height);
    expect(gauge?.style?.borderRadius).toBeUndefined();
  });
});
