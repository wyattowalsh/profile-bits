import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Checklist } from "./Checklist.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Checklist.tsx"),
  "utf8",
);

const DONE_MARK = "\u2713";
const OPEN_MARK = "\u25CB";

describe("Checklist", () => {
  it("fromJsx marks done and open rows without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Checklist, {
          rows: [
            { label: "Write", done: true },
            { label: "Publish", done: false },
          ],
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual([
      DONE_MARK,
      "Write",
      OPEN_MARK,
      "Publish",
    ]);

    expect(
      findNode(node, (candidate) => candidate.text === DONE_MARK)?.style,
    ).toMatchObject({
      color: DARK_THEME.accent,
      fontWeight: 700,
    });
    expect(
      findNode(node, (candidate) => candidate.text === OPEN_MARK)?.style,
    ).toMatchObject({
      color: DARK_THEME.muted,
      fontWeight: 700,
    });
    expect(
      findNode(node, (candidate) => candidate.text === "Write")?.style,
    ).toMatchObject({
      color: DARK_THEME.text,
      fontSize: 14,
      fontWeight: 600,
    });

    const row = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" &&
        collectTexts(candidate).includes("Publish") &&
        collectTexts(candidate).includes(OPEN_MARK),
    );
    expect(row?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    });
  });

  it("reads the done mark from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Checklist, {
          rows: [{ label: "Ship", done: true }],
        }),
      ),
    )) as TakumiNode;

    expect(
      findNode(node, (candidate) => candidate.text === DONE_MARK)?.style?.color,
    ).toBe(LIGHT_THEME.accent);
    expect(
      findNode(node, (candidate) => candidate.text === "Ship")?.style?.color,
    ).toBe(LIGHT_THEME.text);
  });

  it("is labeled rows with a mark, not a children layout", () => {
    expect(SOURCE).toContain("export function Checklist");
    expect(SOURCE).toContain("done");
    expect(SOURCE).toContain("label");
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
