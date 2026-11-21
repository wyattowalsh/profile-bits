import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Skeleton } from "./Skeleton.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

function findAll(
  node: TakumiNode,
  predicate: (candidate: TakumiNode) => boolean,
): TakumiNode[] {
  const matches: TakumiNode[] = [];
  if (predicate(node)) {
    matches.push(node);
  }
  for (const child of node.children ?? []) {
    matches.push(...findAll(child, predicate));
  }
  return matches;
}

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Skeleton.tsx"),
  "utf8",
);

async function renderSkeleton(
  theme: "dark" | "light" = "dark",
  extra?: { count?: number; height?: number; gap?: number },
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Skeleton, extra ?? null)),
  )) as TakumiNode;
}

function blocks(node: TakumiNode, fill: string): TakumiNode[] {
  return findAll(
    node,
    (candidate) =>
      candidate.style?.backgroundColor === fill &&
      candidate.style?.borderRadius === 3,
  );
}

describe("Skeleton", () => {
  it("fromJsx repeats n placeholder blocks without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderSkeleton("dark", { count: 4, height: 10, gap: 6 });
    expect(node.type === "container" || node.type === "text").toBe(true);
    const placeholders = blocks(node, DARK_THEME.border);
    expect(placeholders).toHaveLength(4);
    expect(placeholders[0]?.style).toMatchObject({
      width: "100%",
      height: 10,
      backgroundColor: DARK_THEME.border,
      borderRadius: 3,
    });
    expect(placeholders[0]?.style?.boxShadow).toBeUndefined();
  });

  it("defaults to three blocks and clamps a non-positive count to one", async () => {
    expect(globalThis.document).toBeUndefined();
    expect(blocks(await renderSkeleton(), DARK_THEME.border)).toHaveLength(3);
    expect(
      blocks(await renderSkeleton("dark", { count: 0 }), DARK_THEME.border),
    ).toHaveLength(1);
    expect(
      blocks(
        await renderSkeleton("dark", { count: Number.NaN }),
        DARK_THEME.border,
      ),
    ).toHaveLength(1);
  });

  it("reads placeholder fill from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const placeholders = blocks(
      await renderSkeleton("light", { count: 2 }),
      LIGHT_THEME.border,
    );
    expect(placeholders).toHaveLength(2);
    expect(placeholders[0]?.style?.backgroundColor).toBe(LIGHT_THEME.border);
  });

  it("stays Takumi-safe: div plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function Skeleton");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("readonly count?: number");
    expect(SOURCE).toContain("<div");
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
