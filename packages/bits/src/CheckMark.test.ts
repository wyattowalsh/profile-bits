import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { CheckMark } from "./CheckMark.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "CheckMark.tsx"),
  "utf8",
);

const CHECK_DONE = "\u2713";
const CHECK_OPEN = "\u25CB";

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

async function renderCheck(
  done: boolean,
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(CheckMark, { done })),
  )) as TakumiNode;
}

describe("CheckMark", () => {
  it("fromJsx turns done into a mark character without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const done = await renderCheck(true);
    const open = await renderCheck(false);

    expect(done.type === "container" || done.type === "text").toBe(true);
    expect(collectTexts(done)).toContain(CHECK_DONE);
    expect(collectTexts(open)).toContain(CHECK_OPEN);
    const yes = findNode(done, (candidate) => candidate.text === CHECK_DONE);
    const no = findNode(open, (candidate) => candidate.text === CHECK_OPEN);
    expect(yes?.style).toMatchObject({
      color: DARK_THEME.accent,
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 700,
      lineHeight: 1,
    });
    expect(no?.style).toMatchObject({
      color: DARK_THEME.muted,
      fontWeight: 400,
    });
    expect(yes?.style?.boxShadow).toBeUndefined();
  });

  it("reads the done mark from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderCheck(true, "light");
    const mark = findNode(node, (candidate) => candidate.text === CHECK_DONE);
    expect(mark?.style?.color).toBe(LIGHT_THEME.accent);
    expect(mark?.style?.fontFamily).toBe(LIGHT_THEME.font);
  });

  it("stays Takumi-safe: span plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function CheckMark");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("done");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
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
