import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Pie, piePartColor } from "./Pie.js";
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

function segments(node: TakumiNode): TakumiNode[] {
  return findAll(
    node,
    (candidate) =>
      candidate.style?.height === 8 &&
      candidate.style?.flexGrow === 0 &&
      candidate.style?.flexShrink === 0,
  );
}

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Pie.tsx"),
  "utf8",
);

describe("Pie", () => {
  it("fromJsx draws a stacked bar plus legend labels without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Pie, {
          parts: [
            { label: "TypeScript", value: 1 },
            { label: "Rust", value: 3 },
          ],
        }),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["TypeScript", "Rust"]);
    const track = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" &&
        candidate.style?.height === 8,
    );
    expect(track?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      width: "100%",
      height: 8,
      backgroundColor: DARK_THEME.border,
      borderRadius: 3,
      overflow: "hidden",
    });
    const parts = segments(node);
    expect(parts.map((part) => part.style?.width)).toEqual(["25%", "75%"]);
    expect(parts[0]?.style?.backgroundColor).toBe(
      piePartColor(DARK_THEME, 0, 2),
    );
    expect(parts[1]?.style?.backgroundColor).toBe(
      piePartColor(DARK_THEME, 1, 2),
    );
    expect(parts[0]?.style?.backgroundColor).toBe(DARK_THEME.accent);
    expect(parts[1]?.style?.backgroundColor).toBe(DARK_THEME.text);
    const swatches = findAll(
      node,
      (candidate) =>
        candidate.style?.width === 8 && candidate.style?.height === 8,
    );
    expect(swatches.map((swatch) => swatch.style?.backgroundColor)).toEqual([
      DARK_THEME.accent,
      DARK_THEME.text,
    ]);
    expect(track?.style?.backgroundImage).toBeUndefined();
  });

  it("drops non-positive slices, keeps their labels, and reads light theme color", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Pie, {
          parts: [
            { label: "None", value: 0 },
            { label: "All", value: 4 },
            { label: "Nope", value: -2 },
          ],
        }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(["None", "All", "Nope"]);
    const parts = segments(node);
    expect(parts.map((part) => part.style?.width)).toEqual(["100%"]);
    expect(parts[0]?.style?.backgroundColor).toBe(
      piePartColor(LIGHT_THEME, 1, 3),
    );
    const swatches = findAll(
      node,
      (candidate) =>
        candidate.style?.width === 8 && candidate.style?.height === 8,
    );
    expect(swatches.map((swatch) => swatch.style?.backgroundColor)).toEqual([
      piePartColor(LIGHT_THEME, 0, 3),
      piePartColor(LIGHT_THEME, 1, 3),
      piePartColor(LIGHT_THEME, 2, 3),
    ]);
  });

  it("renders a zero mark when there are no parts", async () => {
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Pie, { parts: [] }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(["0"]);
  });

  it("stays a stacked bar: no conic pie, react-dom, document, or 480 card", () => {
    expect(SOURCE).toContain("export function Pie");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("parts");
    expect(SOURCE).toContain("<Legend");
    expect(SOURCE).toContain('flexDirection: "row"');
    expect(SOURCE).toContain("shareWidth");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("conic");
    expect(SOURCE).not.toContain("clipPath");
    expect(SOURCE).not.toContain("<svg");
    expect(SOURCE).not.toContain("<canvas");
    expect(SOURCE).not.toContain("<ul");
    expect(SOURCE).not.toContain("<li");
    expect(SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
  });
});
