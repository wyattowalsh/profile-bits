import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { readableInk } from "@profile-bits/themes";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Steps } from "./Steps.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Steps.tsx"),
  "utf8",
);

describe("Steps", () => {
  it("fromJsx numbers a sequence of strings in order without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Steps, {
          steps: ["Install", "Build", "Ship"],
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual([
      "1",
      "Install",
      "2",
      "Build",
      "3",
      "Ship",
    ]);

    const column = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "column" &&
        candidate.style?.gap === 6,
    );
    expect(column).toBeDefined();

    const badge = findNode(node, (candidate) => candidate.text === "1");
    expect(badge?.style).toMatchObject({
      backgroundColor: DARK_THEME.accent,
      color: readableInk(DARK_THEME.accent),
      width: 18,
      height: 18,
      borderRadius: 9,
      fontWeight: 700,
    });
    expect(
      findNode(node, (candidate) => candidate.text === "Install")?.style,
    ).toMatchObject({
      color: DARK_THEME.text,
      fontSize: 14,
      fontWeight: 600,
    });
  });

  it("reads the step badge from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Steps, { steps: ["Only"] }),
      ),
    )) as TakumiNode;

    expect(collectTexts(node)).toEqual(["1", "Only"]);
    const badge = findNode(node, (candidate) => candidate.text === "1");
    expect(badge?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
    expect(badge?.style?.color).toBe(readableInk(LIGHT_THEME.accent));
    expect(badge?.style?.backgroundColor).not.toBe(DARK_THEME.accent);
  });

  it("is a numbered sequence, not a children layout", () => {
    expect(SOURCE).toContain("export function Steps");
    expect(SOURCE).toContain("steps");
    expect(SOURCE).toContain("index + 1");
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
