import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Kbd } from "./Kbd.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Kbd.tsx"),
  "utf8",
);

describe("Kbd", () => {
  it("fromJsx draws key cap text without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Kbd, { text: "Esc" }),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["Esc"]);
    const cap = findNode(node, (candidate) => candidate.text === "Esc");
    expect(cap?.style).toMatchObject({
      color: DARK_THEME.text,
      backgroundColor: DARK_THEME.card,
      borderColor: DARK_THEME.border,
      borderWidth: 1,
      borderRadius: 4,
      fontFamily: DARK_THEME.font,
      fontSize: 12,
      fontWeight: 600,
      lineHeight: 1,
      paddingLeft: 6,
      paddingRight: 6,
      paddingTop: 2,
      paddingBottom: 2,
    });
    expect(cap?.style?.borderRadius).not.toBe(999);
    expect(cap?.style?.width).not.toBe(480);
  });

  it("reads key cap ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Kbd, { text: "Ctrl" }),
      ),
    )) as TakumiNode;
    const cap = findNode(node, (candidate) => candidate.text === "Ctrl");
    expect(cap?.style?.color).toBe(LIGHT_THEME.text);
    expect(cap?.style?.backgroundColor).toBe(LIGHT_THEME.card);
    expect(cap?.style?.borderColor).toBe(LIGHT_THEME.border);
  });

  it("stays Takumi-safe: span plus tw/style, no react-dom, document, or 480 card", () => {
    expect(SOURCE).toContain("export function Kbd");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).toContain("borderRadius: KBD_RADIUS");
    expect(SOURCE).not.toContain("<kbd");
    expect(SOURCE).not.toContain("<div");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
  });
});
