import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { MONO_FONT, Mono } from "./Mono.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Mono.tsx"),
  "utf8",
);

describe("Mono", () => {
  it("fromJsx draws an inline monospaced span without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Mono, null, "pnpm"),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["pnpm"]);
    const inline = findNode(node, (candidate) => candidate.text === "pnpm");
    expect(inline?.type).toBe("text");
    expect(inline?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: MONO_FONT,
      fontSize: 12,
      fontWeight: 400,
    });
    expect(inline?.style?.display).toBeUndefined();
    expect(inline?.style?.flexDirection).toBeUndefined();
    expect(inline?.style?.whiteSpace).not.toBe("pre");
    expect(MONO_FONT).toBe("monospace");
  });

  it("reads inline ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Mono, null, "sha"),
      ),
    )) as TakumiNode;
    const inline = findNode(node, (candidate) => candidate.text === "sha");
    expect(inline?.type).toBe("text");
    expect(inline?.style?.color).toBe(LIGHT_THEME.text);
    expect(inline?.style?.fontFamily).toBe("monospace");
    expect(inline?.style?.display).toBeUndefined();
  });

  it("stays an inline span: no block, react-dom, document, or 480 card", () => {
    expect(SOURCE).toContain("export function Mono");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain('MONO_FONT = "monospace"');
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("<div");
    expect(SOURCE).not.toContain("tw=");
    expect(SOURCE).not.toContain('display: "flex"');
    expect(SOURCE).not.toContain('display: "block"');
    expect(SOURCE).not.toContain('whiteSpace: "pre"');
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table|<pre|<code/i);
  });
});
