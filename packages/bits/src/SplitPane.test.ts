import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { SplitPane } from "./SplitPane.js";
import { Text } from "./Text.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "SplitPane.tsx"),
  "utf8",
);

describe("SplitPane", () => {
  it("fromJsx places start and end in two columns without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(SplitPane, {
          start: createElement(Text, null, "start"),
          end: createElement(Text, null, "end"),
          gap: 8,
        }),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["start", "end"]),
    );
    const grid = findNode(
      node,
      (candidate) => candidate.style?.gridTemplateColumns === "1fr 1fr",
    );
    expect(grid?.style).toMatchObject({
      display: "grid",
      width: "100%",
      gridTemplateColumns: "1fr 1fr",
      gap: 8,
    });
    expect(grid?.children).toHaveLength(2);
    expect(grid?.style?.boxShadow).toBeUndefined();
  });

  it("defaults the column gap to 8", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(SplitPane, {
          start: createElement(Text, null, "left"),
          end: createElement(Text, null, "right"),
        }),
      ),
    )) as TakumiNode;
    const grid = findNode(
      node,
      (candidate) => candidate.style?.gridTemplateColumns === "1fr 1fr",
    );
    expect(grid?.style?.gap).toBe(8);
  });

  it("takes start and end rather than a children prop", () => {
    expect(SOURCE).toContain("readonly start: ReactNode");
    expect(SOURCE).toContain("readonly end: ReactNode");
    expect(SOURCE).not.toMatch(/children\?:/);
  });

  it("stays Takumi-safe: div plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function SplitPane");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
    expect(SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(SOURCE).not.toMatch(/(?:^|[^!=<>])=\s*undefined\b/);
  });
});
