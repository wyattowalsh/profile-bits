import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Eyebrow } from "./Eyebrow.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Eyebrow.tsx"),
  "utf8",
);

describe("Eyebrow", () => {
  it("renders a child label with uppercase styling", async () => {
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Eyebrow, null, "Today"),
      ),
    )) as TakumiNode;
    const label = findNode(node, (item) => item.text === "Today");
    expect(label?.style?.textTransform).toBe("uppercase");
  });

  it("fromJsx draws a small uppercase overline without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Eyebrow, { text: "ship\nit" }),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["SHIP IT"]);
    const label = findNode(node, (candidate) => candidate.text === "SHIP IT");
    expect(label?.style).toMatchObject({
      color: DARK_THEME.muted,
      fontFamily: DARK_THEME.font,
      fontSize: 10,
      fontWeight: 600,
      letterSpacing: 1.2,
      lineHeight: 1,
    });
    expect(label?.style?.width).not.toBe(480);
  });

  it("reads overline color from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Eyebrow, { text: "notes" }),
      ),
    )) as TakumiNode;
    const label = findNode(node, (candidate) => candidate.text === "NOTES");
    expect(label?.style?.color).toBe(LIGHT_THEME.muted);
    expect(label?.style?.fontFamily).toBe(LIGHT_THEME.font);
  });

  it("stays Takumi-safe: span plus tw/style, no react-dom, document, or 480 card", () => {
    expect(SOURCE).toContain("export function Eyebrow");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("toUpperCase");
    expect(SOURCE).toContain("letterSpacing: 1.2");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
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
