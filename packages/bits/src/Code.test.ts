import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Code } from "./Code.js";
import { MONO_FONT } from "./Mono.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Code.tsx"),
  "utf8",
);

const SNIPPET = "const a = 1\nconst b = 2";

describe("Code", () => {
  it("fromJsx draws a monospaced block without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Code, null, SNIPPET),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual([SNIPPET]);
    const block = findNode(
      node,
      (candidate) =>
        candidate.style?.display === "flex" &&
        candidate.style?.flexDirection === "column" &&
        candidate.style?.borderRadius === 6,
    );
    expect(block?.type).toBe("container");
    expect(block?.style).toMatchObject({
      display: "flex",
      flexDirection: "column",
      width: "100%",
      backgroundColor: DARK_THEME.card,
      borderColor: DARK_THEME.border,
      borderWidth: 1,
      borderRadius: 6,
      paddingLeft: 8,
      paddingRight: 8,
      paddingTop: 6,
      paddingBottom: 6,
    });
    expect(block?.style?.width).not.toBe(480);
    const code = findNode(node, (candidate) => candidate.text === SNIPPET);
    expect(code?.type).toBe("text");
    expect(code?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: MONO_FONT,
      fontSize: 12,
      fontWeight: 400,
      whiteSpace: "pre",
    });
    expect(code?.style?.display).toBeUndefined();
  });

  it("reads block chrome and mono ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Code, null, "pnpm test"),
      ),
    )) as TakumiNode;
    const block = findNode(
      node,
      (candidate) => candidate.style?.borderRadius === 6,
    );
    const code = findNode(node, (candidate) => candidate.text === "pnpm test");
    expect(block?.style?.backgroundColor).toBe(LIGHT_THEME.card);
    expect(block?.style?.borderColor).toBe(LIGHT_THEME.border);
    expect(code?.style?.color).toBe(LIGHT_THEME.text);
    expect(code?.style?.fontFamily).toBe("monospace");
    expect(code?.style?.whiteSpace).toBe("pre");
  });

  it("stays a div block: no pre/code tags, react-dom, document, or 480 card", () => {
    expect(SOURCE).toContain("export function Code");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).toContain('display: "flex"');
    expect(SOURCE).toContain('flexDirection: "column"');
    expect(SOURCE).toContain("fontFamily: MONO_FONT");
    expect(SOURCE).toContain('whiteSpace: "pre"');
    expect(SOURCE).not.toContain("<pre");
    expect(SOURCE).not.toContain("<code");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
  });
});
