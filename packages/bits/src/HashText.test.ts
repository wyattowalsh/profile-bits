import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { HASH_KEEP, HashText, shortenHash } from "./HashText.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "HashText.tsx"),
  "utf8",
);

const FULL = "0123456789abcdef";

describe("HashText", () => {
  it("shortens long ids and keeps short ones", () => {
    expect(HASH_KEEP).toBe(7);
    expect(shortenHash(FULL)).toBe("0123456\u2026");
    expect(shortenHash("0123456")).toBe("0123456");
    expect(shortenHash("abc")).toBe("abc");
    expect(shortenHash(FULL, 4)).toBe("0123\u2026");
    expect(shortenHash(FULL, Number.NaN)).toBe("0123456\u2026");
    expect(shortenHash(FULL, 0)).toBe("0123456\u2026");
  });

  it("fromJsx draws the shortened id as an inline mono span without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(HashText, { value: FULL, length: 8 }),
      ),
    )) as TakumiNode;
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["01234567\u2026"]);
    const hash = findNode(
      node,
      (candidate) => candidate.text === "01234567\u2026",
    );
    expect(hash?.type).toBe("text");
    expect(hash?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: MONO_FONT,
      fontSize: 12,
      fontWeight: 400,
    });
    expect(hash?.style?.display).toBeUndefined();
    expect(hash?.style?.flexDirection).toBeUndefined();
  });

  it("reads shortened id ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(HashText, { value: "abc" }),
      ),
    )) as TakumiNode;
    const hash = findNode(node, (candidate) => candidate.text === "abc");
    expect(hash?.type).toBe("text");
    expect(hash?.style?.color).toBe(LIGHT_THEME.text);
    expect(hash?.style?.fontFamily).toBe("monospace");
  });

  it("stays Takumi-safe: inline Mono, no block, react-dom, document, or 480 card", () => {
    expect(SOURCE).toContain("export function HashText");
    expect(SOURCE).toContain("shortenHash");
    expect(SOURCE).toContain("<Mono>");
    expect(SOURCE).toContain("\\u2026");
    expect(SOURCE).not.toContain("<div");
    expect(SOURCE).not.toContain('display: "block"');
    expect(SOURCE).not.toContain('display: "flex"');
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table|<pre|<code/i);
  });
});
