import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Funnel, type FunnelStage } from "./Funnel.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Funnel.tsx"),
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

async function renderFunnel(
  stages: readonly FunnelStage[],
  theme: "dark" | "light" = "dark",
  gap?: number,
): Promise<TakumiNode> {
  const props = gap === undefined ? { stages } : { stages, gap };
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Funnel, props)),
  )) as TakumiNode;
}

function bars(node: TakumiNode): TakumiNode[] {
  return findAll(
    node,
    (candidate) =>
      candidate.style?.height === 8 &&
      candidate.style?.backgroundColor === DARK_THEME.accent,
  );
}

describe("Funnel", () => {
  it("is Takumi-safe stage bars, not a polygon or a card", () => {
    expect(SOURCE).toContain("export function Funnel");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("stages");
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

  it("fromJsx draws decreasing stage widths from the values", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderFunnel([
      { label: "Visits", value: 80 },
      { label: "Signups", value: 40 },
      { label: "Paid", value: 20 },
    ]);
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual([
      "Visits",
      "80",
      "Signups",
      "40",
      "Paid",
      "20",
    ]);
    const column = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "column" &&
        candidate.style?.gap === 6 &&
        candidate.style?.alignItems === "center",
    );
    expect(column).toBeDefined();
    const stageBars = bars(node);
    expect(stageBars.map((bar) => bar.style?.width)).toEqual([
      "100%",
      "50%",
      "25%",
    ]);
    expect(stageBars[0]?.style?.backgroundColor).toBe(DARK_THEME.accent);
    expect(stageBars[0]?.style?.borderRadius).toBe(3);
  });

  it("uses a zero-width bar for a non-positive stage and honors gap", async () => {
    const node = await renderFunnel(
      [
        { label: "Top", value: 10 },
        { label: "None", value: 0 },
      ],
      "dark",
      10,
    );
    expect(collectTexts(node)).toEqual(["Top", "10", "None", "0"]);
    const column = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "column" &&
        candidate.style?.gap === 10,
    );
    expect(column).toBeDefined();
    expect(bars(node).map((bar) => bar.style?.width)).toEqual(["100%", "0%"]);
  });

  it("reads the stage bar from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderFunnel([{ label: "Only", value: 5 }], "light");
    const bar = findNode(node, (candidate) => candidate.style?.height === 8);
    expect(bar?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
    expect(bar?.style?.backgroundColor).not.toBe(DARK_THEME.accent);
    expect(bar?.style?.width).toBe("100%");
  });
});
