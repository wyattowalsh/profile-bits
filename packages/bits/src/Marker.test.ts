import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Marker } from "./Marker.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Marker.tsx"),
  "utf8",
);

const MARKER_MARK = "\u25CF";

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

async function renderMarker(
  props: { label: string; value?: string },
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Marker, props)),
  )) as TakumiNode;
}

describe("Marker", () => {
  it("is one Takumi-safe labeled point", () => {
    expect(SOURCE).toContain("export function Marker");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("label");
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

  it("fromJsx renders one point with its label and value", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderMarker({ label: "p95", value: "240ms" });
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual([MARKER_MARK, "p95", "240ms"]);
    const points = findAll(
      node,
      (candidate) =>
        candidate.style?.width === 8 && candidate.style?.height === 8,
    );
    expect(points).toHaveLength(1);
    expect(points[0]?.style).toMatchObject({
      borderRadius: 4,
      backgroundColor: DARK_THEME.accent,
      color: DARK_THEME.accent,
    });
    const label = findNode(node, (candidate) => candidate.text === "p95");
    const value = findNode(node, (candidate) => candidate.text === "240ms");
    expect(label?.style?.color).toBe(DARK_THEME.text);
    expect(value?.style?.color).toBe(DARK_THEME.muted);
  });

  it("omits a missing or blank value instead of printing undefined", async () => {
    const missing = await renderMarker({ label: "now" });
    expect(collectTexts(missing)).toEqual([MARKER_MARK, "now"]);
    expect(collectTexts(missing)).not.toContain("undefined");
    const blank = await renderMarker({ label: "now", value: "" });
    expect(collectTexts(blank)).toEqual([MARKER_MARK, "now"]);
  });

  it("reads the point and label from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderMarker({ label: "peak" }, "light");
    const point = findNode(
      node,
      (candidate) =>
        candidate.style?.width === 8 && candidate.style?.height === 8,
    );
    const label = findNode(node, (candidate) => candidate.text === "peak");
    expect(point?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
    expect(label?.style?.color).toBe(LIGHT_THEME.text);
    expect(point?.style?.backgroundColor).not.toBe(DARK_THEME.accent);
  });
});
