import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Table } from "./Table.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Table.tsx"),
  "utf8",
);

describe("Table", () => {
  it("accepts upstream column labels and rows in the same grid", async () => {
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Table, {
          columns: ["Mode", "Rating"],
          rows: [["Rapid", "1800"]],
        }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(["Mode", "Rating", "Rapid", "1800"]);
    expect(
      findNode(node, (item) => item.style?.display === "grid")?.style
        ?.gridTemplateColumns,
    ).toBe("repeat(2, 1fr)");
  });

  it("fromJsx lays out headers and rows in a grid without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Table, {
          headers: ["Lang", "Share"],
          rows: [["TypeScript", "70"], ["Rust"]],
        }),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual([
      "Lang",
      "Share",
      "TypeScript",
      "70",
      "Rust",
    ]);
    const grid = findNode(
      node,
      (candidate) => candidate.style?.display === "grid",
    );
    expect(grid?.type).toBe("container");
    expect(grid?.style).toMatchObject({
      display: "grid",
      width: "100%",
      gridTemplateColumns: "repeat(2, 1fr)",
      gap: 4,
    });
    expect(grid?.children?.length).toBe(6);
    expect(grid?.style?.width).not.toBe(480);
    const header = findNode(node, (candidate) => candidate.text === "Lang");
    const body = findNode(node, (candidate) => candidate.text === "Rust");
    expect(header?.style).toMatchObject({
      color: DARK_THEME.muted,
      backgroundColor: DARK_THEME.card,
      fontFamily: DARK_THEME.font,
      fontSize: 10,
      fontWeight: 600,
    });
    expect(body?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 12,
      fontWeight: 400,
    });
    expect(body?.style?.backgroundColor).toBeUndefined();
  });

  it("reads header and body colors from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Table, {
          headers: ["Name"],
          rows: [["alpha"]],
        }),
      ),
    )) as TakumiNode;
    const header = findNode(node, (candidate) => candidate.text === "Name");
    const body = findNode(node, (candidate) => candidate.text === "alpha");
    expect(header?.style?.color).toBe(LIGHT_THEME.muted);
    expect(header?.style?.backgroundColor).toBe(LIGHT_THEME.card);
    expect(body?.style?.color).toBe(LIGHT_THEME.text);
  });

  it("widens the grid to the longest row when headers are shorter", async () => {
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Table, {
          headers: ["A"],
          rows: [["one", "two"]],
        }),
      ),
    )) as TakumiNode;
    const grid = findNode(
      node,
      (candidate) => candidate.style?.display === "grid",
    );
    expect(grid?.style?.gridTemplateColumns).toBe("repeat(2, 1fr)");
    expect(collectTexts(node)).toEqual(["A", "one", "two"]);
    expect(grid?.children?.length).toBe(4);
  });

  it("stays Takumi-safe: div/span grid, no table tag, react-dom, document, or 480 card", () => {
    expect(SOURCE).toContain("export function Table");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("headers");
    expect(SOURCE).toContain("rows");
    expect(SOURCE).toContain('display: "grid"');
    expect(SOURCE).toContain("gridTemplateColumns");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("<table");
    expect(SOURCE).not.toContain("<td");
    expect(SOURCE).not.toContain("<th");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg/i);
  });
});
