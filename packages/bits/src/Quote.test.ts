import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Quote } from "./Quote.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Quote.tsx"),
  "utf8",
);

describe("Quote", () => {
  it("fromJsx draws quote text plus attribution without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Quote, {
          text: "Stay curious",
          attribution: "Ada",
        }),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["Stay curious", "Ada"]);
    const quote = findNode(
      node,
      (candidate) => candidate.text === "Stay curious",
    );
    const credit = findNode(node, (candidate) => candidate.text === "Ada");
    const bar = findNode(
      node,
      (candidate) =>
        candidate.style?.width === 3 &&
        candidate.style?.backgroundColor === DARK_THEME.accent,
    );
    expect(quote?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 400,
    });
    expect(credit?.style).toMatchObject({
      color: DARK_THEME.muted,
      fontFamily: DARK_THEME.font,
      fontSize: 12,
      fontWeight: 400,
    });
    expect(bar).toBeDefined();
    expect(bar?.style).toMatchObject({
      width: 3,
      alignSelf: "stretch",
      backgroundColor: DARK_THEME.accent,
      borderRadius: 2,
    });
  });

  it("omits a blank attribution and reads light theme ink", async () => {
    expect(globalThis.document).toBeUndefined();
    const omitted = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Quote, { text: "Only the line" }),
      ),
    )) as TakumiNode;
    expect(collectTexts(omitted)).toEqual(["Only the line"]);

    const blank = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Quote, { text: "Light line", attribution: "   " }),
      ),
    )) as TakumiNode;
    expect(collectTexts(blank)).toEqual(["Light line"]);
    const quote = findNode(
      blank,
      (candidate) => candidate.text === "Light line",
    );
    const bar = findNode(blank, (candidate) => candidate.style?.width === 3);
    expect(quote?.style?.color).toBe(LIGHT_THEME.text);
    expect(bar?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
  });

  it("stays Takumi-safe: div/span, no react-dom, document, or 480 card", () => {
    expect(SOURCE).toContain("export function Quote");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("attribution");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).toContain('credit !== ""');
    expect(SOURCE).not.toContain("<blockquote");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
  });
});
