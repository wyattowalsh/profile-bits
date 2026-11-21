import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Orbit } from "./Orbit.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Orbit.tsx"),
  "utf8",
);

describe("Orbit", () => {
  it("fromJsx places labels in a column without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Orbit, { labels: ["Sun", "Earth", "Moon"] }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["Sun", "Earth", "Moon"]);
    const column = findNode(
      node,
      (candidate) => candidate.style?.flexDirection === "column",
    );
    expect(column?.style).toMatchObject({
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 6,
      width: "100%",
    });
    expect(
      findNode(node, (candidate) => candidate.text === "Earth")?.style,
    ).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 600,
    });
  });

  it("reads label ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Orbit, { labels: ["Sun"] }),
      ),
    )) as TakumiNode;

    const sun = findNode(node, (candidate) => candidate.text === "Sun");
    expect(sun?.style?.color).toBe(LIGHT_THEME.text);
    expect(sun?.style?.color).not.toBe(DARK_THEME.text);
  });

  it("is a column of labels, not an absolute circle or a children layout", () => {
    expect(SOURCE).toContain("export function Orbit");
    expect(SOURCE).toContain("labels");
    expect(SOURCE).toContain('flexDirection: "column"');
    expect(SOURCE).not.toContain("position:");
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
