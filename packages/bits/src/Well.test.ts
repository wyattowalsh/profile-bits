import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Text } from "./Text.js";
import { Theme } from "./Theme.js";
import { Well } from "./Well.js";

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
  join(dirname(fileURLToPath(import.meta.url)), "Well.tsx"),
  "utf8",
);

async function renderWell(
  theme: "dark" | "light" = "dark",
  padding?: number,
): Promise<TakumiNode> {
  const props = padding === undefined ? null : { padding };
  return (await fromJsx(
    createElement(
      Theme,
      { theme },
      createElement(Well, props, createElement(Text, null, "surface")),
    ),
  )) as TakumiNode;
}

function wellOf(node: TakumiNode): TakumiNode | undefined {
  return findNode(node, (candidate) => candidate.style?.borderWidth === 1);
}

describe("Well", () => {
  it("fromJsx places children on a bordered surface without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderWell("dark", 8);
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toContain("surface");
    const well = wellOf(node);
    expect(well?.style).toMatchObject({
      display: "flex",
      flexDirection: "column",
      width: "100%",
      backgroundColor: DARK_THEME.card,
      borderColor: DARK_THEME.border,
      borderWidth: 1,
      paddingTop: 8,
      paddingRight: 8,
      paddingBottom: 8,
      paddingLeft: 8,
    });
    expect(well?.style?.borderRadius).toBeUndefined();
    expect(well?.style?.boxShadow).toBeUndefined();
  });

  it("reads the surface from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const well = wellOf(await renderWell("light"));
    expect(well?.style?.backgroundColor).toBe(LIGHT_THEME.card);
    expect(well?.style?.borderColor).toBe(LIGHT_THEME.border);
    expect(well?.style?.paddingTop).toBe(8);
  });

  it("stays Takumi-safe: div plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function Well");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("children?: ReactNode");
    expect(SOURCE).toContain("borderWidth: 1");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("borderRadius");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
    expect(SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(SOURCE).not.toMatch(/(?:^|[^!=<>])=\s*undefined\b/);
  });
});
