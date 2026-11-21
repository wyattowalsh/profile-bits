import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Caption } from "./Caption.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Caption.tsx"),
  "utf8",
);

describe("Caption", () => {
  it("fromJsx draws one secondary line without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Caption, { text: "Updated yesterday" }),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["Updated yesterday"]);
    const line = findNode(
      node,
      (candidate) => candidate.text === "Updated yesterday",
    );
    expect(line?.type).toBe("text");
    expect(line?.style).toMatchObject({
      color: DARK_THEME.muted,
      fontFamily: DARK_THEME.font,
      fontSize: 12,
      fontWeight: 400,
      whiteSpace: "nowrap",
      overflow: "hidden",
    });
    expect(line?.style?.flexDirection).toBeUndefined();
    expect(line?.style?.width).not.toBe(480);
  });

  it("collapses newlines into that single line and reads light muted ink", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Caption, { text: "top\nbottom" }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(["top bottom"]);
    const line = findNode(node, (candidate) => candidate.text === "top bottom");
    expect(line?.style?.color).toBe(LIGHT_THEME.muted);
    expect(line?.style?.whiteSpace).toBe("nowrap");
  });

  it("stays Takumi-safe: one span, no react-dom, document, or 480 card", () => {
    expect(SOURCE).toContain("export function Caption");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain('whiteSpace: "nowrap"');
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("<div");
    expect(SOURCE).not.toContain("flexDirection");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
  });
});
