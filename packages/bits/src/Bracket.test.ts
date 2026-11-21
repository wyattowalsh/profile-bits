import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Bracket } from "./Bracket.js";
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

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Bracket.tsx"),
  "utf8",
);

const PAIR_MARK = "\u2013";

describe("Bracket", () => {
  it("fromJsx shows pairs as rows without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Bracket, {
          pairs: [
            ["Ada", "Grace"],
            ["Lin", "Ken"],
          ],
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual([
      "Ada",
      PAIR_MARK,
      "Grace",
      "Lin",
      PAIR_MARK,
      "Ken",
    ]);

    const rows = findAll(
      node,
      (candidate) => candidate.style?.flexDirection === "row",
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      width: "100%",
      borderLeftWidth: 2,
      borderLeftColor: DARK_THEME.border,
      paddingLeft: 8,
    });
    expect(collectTexts(rows[0] ?? node)).toEqual(["Ada", PAIR_MARK, "Grace"]);
    expect(collectTexts(rows[1] ?? node)).toEqual(["Lin", PAIR_MARK, "Ken"]);
    expect(
      findNode(node, (candidate) => candidate.text === "Ada")?.style,
    ).toMatchObject({
      color: DARK_THEME.text,
      fontSize: 14,
      fontWeight: 600,
    });
    expect(
      findNode(node, (candidate) => candidate.text === PAIR_MARK)?.style?.color,
    ).toBe(DARK_THEME.muted);
  });

  it("reads pair ink and the rail from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Bracket, { pairs: [["Ada", "Grace"]] }),
      ),
    )) as TakumiNode;

    const row = findNode(
      node,
      (candidate) => candidate.style?.flexDirection === "row",
    );
    expect(row?.style?.borderLeftColor).toBe(LIGHT_THEME.border);
    expect(
      findNode(node, (candidate) => candidate.text === "Grace")?.style?.color,
    ).toBe(LIGHT_THEME.text);
    expect(row?.style?.borderLeftColor).not.toBe(DARK_THEME.border);
  });

  it("is pair rows, not a children layout", () => {
    expect(SOURCE).toContain("export function Bracket");
    expect(SOURCE).toContain("pairs");
    expect(SOURCE).toContain('flexDirection: "row"');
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
