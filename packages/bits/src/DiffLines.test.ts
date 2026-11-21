import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { readableInk } from "@profile-bits/themes";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { DiffLines } from "./DiffLines.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "DiffLines.tsx"),
  "utf8",
);

const LINES = [
  { text: "kept", kind: "ctx" },
  { text: "added", kind: "add" },
  { text: "removed", kind: "del" },
] as const;

describe("DiffLines", () => {
  it("fromJsx paints add, del, and ctx rows without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(DiffLines, { lines: LINES }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["kept", "+", "added", "-", "removed"]);

    const added = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" &&
        collectTexts(candidate).includes("added"),
    );
    expect(added?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      backgroundColor: DARK_THEME.accent,
      color: readableInk(DARK_THEME.accent),
    });
    expect(
      findNode(node, (candidate) => candidate.text === "added")?.style?.color,
    ).toBe(readableInk(DARK_THEME.accent));

    const removed = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" &&
        collectTexts(candidate).includes("removed"),
    );
    expect(removed?.style?.backgroundColor).toBe(DARK_THEME.border);
    expect(
      findNode(node, (candidate) => candidate.text === "removed")?.style?.color,
    ).toBe(DARK_THEME.text);

    const kept = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" &&
        collectTexts(candidate).includes("kept"),
    );
    expect(kept?.style?.backgroundColor).toBe(DARK_THEME.card);
    expect(
      findNode(node, (candidate) => candidate.text === "kept")?.style?.color,
    ).toBe(DARK_THEME.muted);
    expect(collectTexts(kept ?? node)).toEqual(["kept"]);
  });

  it("reads an added row from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(DiffLines, {
          lines: [{ text: "added", kind: "add" }],
        }),
      ),
    )) as TakumiNode;

    const added = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" &&
        collectTexts(candidate).includes("added"),
    );
    expect(added?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
    expect(added?.style?.backgroundColor).not.toBe(DARK_THEME.accent);
    expect(
      findNode(node, (candidate) => candidate.text === "added")?.style?.color,
    ).toBe(readableInk(LIGHT_THEME.accent));
  });

  it("is diff rows, not a children layout", () => {
    expect(SOURCE).toContain("export function DiffLines");
    expect(SOURCE).toContain('"add"');
    expect(SOURCE).toContain('"del"');
    expect(SOURCE).toContain('"ctx"');
    expect(SOURCE).not.toMatch(/children\?:/);
  });

  it("stays Takumi-safe: div plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
    expect(SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(SOURCE).not.toMatch(/:\s*undefined\b/);
    expect(SOURCE).not.toMatch(/(?<![!=])=\s*undefined\b/);
  });
});
