import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Radar, type RadarAxis } from "./Radar.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Radar.tsx"),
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

async function renderRadar(
  axes: readonly RadarAxis[],
  theme: "dark" | "light" = "dark",
  gap?: number,
): Promise<TakumiNode> {
  const props = gap === undefined ? { axes } : { axes, gap };
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Radar, props)),
  )) as TakumiNode;
}

function fills(node: TakumiNode, accent: string): TakumiNode[] {
  return findAll(
    node,
    (candidate) =>
      candidate.style?.height === 6 &&
      candidate.style?.backgroundColor === accent &&
      candidate.style?.borderRadius === undefined,
  );
}

describe("Radar", () => {
  it("is a Takumi-safe axis list, not a polygon", () => {
    expect(SOURCE).toContain("export function Radar");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("axes");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toMatch(/polygon/i);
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

  it("fromJsx lists axis labels with percent bars", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderRadar([
      { label: "Speed", value: 80 },
      { label: "Power", value: 35 },
    ]);
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["Speed", "80%", "Power", "35%"]);
    const list = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "column" &&
        candidate.style?.gap === 6,
    );
    expect(list?.style?.width).toBe("100%");
    const tracks = findAll(
      node,
      (candidate) =>
        candidate.style?.height === 6 &&
        candidate.style?.backgroundColor === DARK_THEME.border,
    );
    expect(tracks).toHaveLength(2);
    expect(tracks[0]?.style).toMatchObject({
      width: "100%",
      borderRadius: 3,
      overflow: "hidden",
    });
    expect(
      fills(node, DARK_THEME.accent).map((bar) => bar.style?.width),
    ).toEqual(["80%", "35%"]);
    const label = findNode(node, (candidate) => candidate.text === "Speed");
    expect(label?.style?.color).toBe(DARK_THEME.text);
  });

  it("clamps percent bars to 0-100 and honors gap", async () => {
    const node = await renderRadar(
      [
        { label: "Over", value: 140 },
        { label: "Under", value: -5 },
        { label: "Missing", value: Number.NaN },
      ],
      "dark",
      9,
    );
    expect(collectTexts(node)).toEqual([
      "Over",
      "100%",
      "Under",
      "0%",
      "Missing",
      "0%",
    ]);
    const list = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "column" &&
        candidate.style?.gap === 9,
    );
    expect(list).toBeDefined();
    expect(
      fills(node, DARK_THEME.accent).map((bar) => bar.style?.width),
    ).toEqual(["100%", "0%", "0%"]);
  });

  it("reads track and fill colors from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderRadar([{ label: "Aim", value: 50 }], "light");
    const track = findNode(
      node,
      (candidate) =>
        candidate.style?.height === 6 && candidate.style?.width === "100%",
    );
    expect(track?.style?.backgroundColor).toBe(LIGHT_THEME.border);
    expect(fills(node, LIGHT_THEME.accent)[0]?.style?.width).toBe("50%");
    expect(fills(node, LIGHT_THEME.accent)[0]?.style?.backgroundColor).not.toBe(
      DARK_THEME.accent,
    );
  });
});
