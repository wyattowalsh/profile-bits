import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { FileTree } from "./FileTree.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "FileTree.tsx"),
  "utf8",
);

describe("FileTree", () => {
  it("fromJsx indents names by depth without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(FileTree, {
          entries: [
            { name: "src", depth: 0 },
            { name: "bits", depth: 1 },
            { name: "Calendar.tsx", depth: 2 },
          ],
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["src", "bits", "Calendar.tsx"]);

    expect(
      findNode(node, (candidate) => candidate.text === "src")?.style,
    ).toMatchObject({
      paddingLeft: 0,
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 600,
    });
    expect(
      findNode(node, (candidate) => candidate.text === "bits")?.style
        ?.paddingLeft,
    ).toBe(12);
    expect(
      findNode(node, (candidate) => candidate.text === "Calendar.tsx")?.style
        ?.paddingLeft,
    ).toBe(24);

    const column = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "column" &&
        candidate.style?.gap === 4,
    );
    expect(column).toBeDefined();
  });

  it("clamps a negative depth and reads light theme ink", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(FileTree, {
          entries: [{ name: "orphan", depth: -3 }],
        }),
      ),
    )) as TakumiNode;

    const orphan = findNode(node, (candidate) => candidate.text === "orphan");
    expect(orphan?.style?.paddingLeft).toBe(0);
    expect(orphan?.style?.color).toBe(LIGHT_THEME.text);
    expect(orphan?.style?.color).not.toBe(DARK_THEME.text);
  });

  it("is indented names, not a children layout", () => {
    expect(SOURCE).toContain("export function FileTree");
    expect(SOURCE).toContain("depth");
    expect(SOURCE).toContain("paddingLeft");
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
