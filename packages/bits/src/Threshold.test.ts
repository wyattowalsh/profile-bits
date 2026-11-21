import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Theme } from "./Theme.js";
import { Threshold } from "./Threshold.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Threshold.tsx"),
  "utf8",
);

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

async function renderThreshold(
  props: { value: number; limit: number; label?: string },
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Threshold, props)),
  )) as TakumiNode;
}

function fill(node: TakumiNode, accent: string): TakumiNode | undefined {
  return findNode(
    node,
    (candidate) =>
      candidate.style?.height === 6 &&
      candidate.style?.backgroundColor === accent,
  );
}

describe("Threshold", () => {
  it("is a Takumi-safe bar with a limit label", () => {
    expect(SOURCE).toContain("export function Threshold");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("limit");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toContain("CARD_WIDTH");
    expect(SOURCE).not.toMatch(/\bfetch\b/);
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table|<img/i);
    expect(SOURCE).not.toMatch(/=\s*\{undefined\}/);
    expect(SOURCE).not.toMatch(/children\?:/);
  });

  it("fromJsx fills the bar to value over limit and shows the limit", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderThreshold({ value: 40, limit: 80 });
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toEqual(["40", "80"]);
    const track = findNode(
      node,
      (candidate) =>
        candidate.style?.height === 6 && candidate.style?.width === "100%",
    );
    expect(track?.style).toMatchObject({
      backgroundColor: DARK_THEME.border,
      borderRadius: 3,
      overflow: "hidden",
    });
    expect(fill(node, DARK_THEME.accent)?.style?.width).toBe("50%");
    const limit = findNode(node, (candidate) => candidate.text === "80");
    expect(limit?.style?.color).toBe(DARK_THEME.muted);
  });

  it("clamps past the limit, drops a blank caption, and shows a caption", async () => {
    const over = await renderThreshold({
      value: 150,
      limit: 100,
      label: "cap",
    });
    expect(collectTexts(over)).toEqual(["cap", "150", "100"]);
    expect(fill(over, DARK_THEME.accent)?.style?.width).toBe("100%");

    const emptyCap = await renderThreshold({
      value: 10,
      limit: 0,
      label: "",
    });
    expect(collectTexts(emptyCap)).toEqual(["10", "0"]);
    expect(collectTexts(emptyCap)).not.toContain("undefined");
    expect(fill(emptyCap, DARK_THEME.accent)?.style?.width).toBe("0%");
  });

  it("reads the bar from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderThreshold({ value: 25, limit: 100 }, "light");
    const track = findNode(
      node,
      (candidate) =>
        candidate.style?.height === 6 && candidate.style?.width === "100%",
    );
    expect(track?.style?.backgroundColor).toBe(LIGHT_THEME.border);
    expect(fill(node, LIGHT_THEME.accent)?.style?.width).toBe("25%");
    expect(fill(node, LIGHT_THEME.accent)?.style?.backgroundColor).not.toBe(
      DARK_THEME.accent,
    );
  });
});
