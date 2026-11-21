import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Theme } from "./Theme.js";
import { Timeline } from "./Timeline.js";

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
  join(dirname(fileURLToPath(import.meta.url)), "Timeline.tsx"),
  "utf8",
);

const MARK = "\u25CF";

describe("Timeline", () => {
  it("maps upstream titles and optional metadata and honors the row gap", async () => {
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Timeline, {
          items: [{ title: "Commit", meta: "2h" }, { title: "Release" }],
          gap: 12,
        }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual([MARK, "Commit", "2h", MARK, "Release"]);
    expect(
      findNode(node, (item) => item.style?.flexDirection === "column")?.style
        ?.gap,
    ).toBe(12);
  });

  it("fromJsx stacks ordered events with optional times without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(Timeline, {
          events: [
            { label: "Opened", time: "09:00" },
            { label: "Merged", time: "15:40" },
            { label: "Noted" },
          ],
        }),
      ),
    )) as TakumiNode;

    expect(node.type === "container" || node.type === "text").toBe(true);
    const texts = collectTexts(node);
    expect(texts).toEqual([
      MARK,
      "Opened",
      "09:00",
      MARK,
      "Merged",
      "15:40",
      MARK,
      "Noted",
    ]);

    const column = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "column" &&
        candidate.style?.gap === 6,
    );
    expect(column).toBeDefined();

    const row = findNode(
      node,
      (candidate) =>
        candidate.style?.flexDirection === "row" &&
        candidate.style?.justifyContent === "space-between" &&
        collectTexts(candidate).includes("Opened"),
    );
    expect(row?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    });

    expect(
      findNode(node, (candidate) => candidate.text === "Opened")?.style,
    ).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 14,
      fontWeight: 600,
    });
    expect(
      findNode(node, (candidate) => candidate.text === "09:00")?.style,
    ).toMatchObject({
      color: DARK_THEME.muted,
      fontSize: 12,
      fontWeight: 400,
    });
    expect(
      findNode(node, (candidate) => candidate.text === MARK)?.style,
    ).toMatchObject({
      color: DARK_THEME.accent,
      fontWeight: 700,
    });
  });

  it("omits a blank time and reads light theme ink", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(Timeline, {
          events: [{ label: "Solo", time: "" }],
        }),
      ),
    )) as TakumiNode;

    expect(collectTexts(node)).toEqual([MARK, "Solo"]);
    expect(
      findNode(node, (candidate) => candidate.text === "Solo")?.style?.color,
    ).toBe(LIGHT_THEME.text);
    expect(
      findNode(node, (candidate) => candidate.text === MARK)?.style?.color,
    ).toBe(LIGHT_THEME.accent);
  });

  it("is ordered event rows, not a children layout", () => {
    expect(SOURCE).toContain("export function Timeline");
    expect(SOURCE).toContain("label");
    expect(SOURCE).toContain("time");
    expect(SOURCE).not.toMatch(/children\?:/);
    expect(SOURCE).not.toContain("Heatmap");
    expect(SOURCE).not.toContain("Grid");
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
