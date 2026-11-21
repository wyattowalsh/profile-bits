import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Cluster } from "./Cluster.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Cluster.tsx"),
  "utf8",
);

describe("Cluster", () => {
  it("fromJsx wraps children in a row without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(
          Cluster,
          null,
          createElement(Text, null, "alpha"),
          createElement(Text, null, "beta"),
          createElement(Text, null, "gamma"),
        ),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["alpha", "beta", "gamma"]);
    const row = findNode(
      node,
      (candidate) => candidate.style?.flexWrap === "wrap",
    );
    expect(row?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 8,
      width: "100%",
    });
  });

  it("honors a custom wrap gap", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(
          Cluster,
          { gap: 4 },
          createElement(Text, null, "one"),
          createElement(Text, null, "two"),
        ),
      ),
    )) as TakumiNode;

    const row = findNode(
      node,
      (candidate) => candidate.style?.flexWrap === "wrap",
    );
    expect(row?.style?.gap).toBe(4);
    expect(row?.style?.flexDirection).toBe("row");
    expect(collectTexts(node)).toEqual(["one", "two"]);
  });

  it("is a wrapping row, not Grid cells", () => {
    expect(SOURCE).toContain("export function Cluster");
    expect(SOURCE).toContain('flexWrap: "wrap"');
    expect(SOURCE).toContain('flexDirection: "row"');
    expect(SOURCE).toContain("children?");
    expect(SOURCE).not.toContain("gridTemplateColumns");
    expect(SOURCE).not.toMatch(/Heatmap|Board/);
  });

  it("stays Takumi-safe: div plus tw/style, no react-dom, document, or HTTP", () => {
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
    expect(SOURCE).not.toMatch(/:\s*undefined\b/);
    expect(SOURCE).not.toMatch(/(?<![!=])=\s*undefined\b/);
  });
});
