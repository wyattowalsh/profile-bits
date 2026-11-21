import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Swatch, type SwatchProps } from "./Swatch.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Swatch.tsx"),
  "utf8",
);

const SWATCH_MARK = "\u25A0";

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

function swatchProps(color?: string, size?: number): SwatchProps {
  if (color !== undefined && size !== undefined) {
    return { color, size };
  }
  if (color !== undefined) {
    return { color };
  }
  if (size !== undefined) {
    return { size };
  }
  return {};
}

async function renderSwatch(
  theme: "dark" | "light" = "dark",
  color?: string,
  size?: number,
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(
      Theme,
      { theme },
      createElement(Swatch, swatchProps(color, size)),
    ),
  )) as TakumiNode;
}

function square(node: TakumiNode): TakumiNode | undefined {
  return findNode(
    node,
    (candidate) =>
      candidate.style?.width === candidate.style?.height &&
      typeof candidate.style?.backgroundColor === "string" &&
      candidate.style?.borderRadius === 2,
  );
}

describe("Swatch", () => {
  it("fromJsx paints a color square from theme accent without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderSwatch();

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toContain(SWATCH_MARK);
    expect(square(node)?.style).toMatchObject({
      display: "flex",
      width: 12,
      height: 12,
      borderRadius: 2,
      backgroundColor: DARK_THEME.accent,
      color: DARK_THEME.accent,
      fontFamily: DARK_THEME.font,
      fontSize: 12,
      lineHeight: 1,
    });
    expect(square(node)?.style?.borderRadius).not.toBe(6);
    expect(square(node)?.style?.boxShadow).toBeUndefined();
  });

  it("uses a color prop and falls back when the color is empty", async () => {
    const tinted = await renderSwatch("dark", LIGHT_THEME.accent, 20);
    expect(square(tinted)?.style).toMatchObject({
      width: 20,
      height: 20,
      backgroundColor: LIGHT_THEME.accent,
      color: LIGHT_THEME.accent,
      fontSize: 20,
      borderRadius: 2,
    });
    expect(square(await renderSwatch("dark", ""))?.style?.backgroundColor).toBe(
      DARK_THEME.accent,
    );
  });

  it("reads the default square from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderSwatch("light");
    expect(square(node)?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
    expect(square(node)?.style?.fontFamily).toBe(LIGHT_THEME.font);
  });

  it("stays Takumi-safe: a square div, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function Swatch");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("theme.accent");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("<img");
    expect(SOURCE).not.toContain("size / 2");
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
