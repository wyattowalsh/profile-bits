import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Aspect } from "./Aspect.js";
import { Text } from "./Text.js";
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
  join(dirname(fileURLToPath(import.meta.url)), "Aspect.tsx"),
  "utf8",
);

async function renderAspect(ratio?: number): Promise<TakumiNode> {
  const props = ratio === undefined ? null : { ratio };
  return (await fromJsx(
    createElement(
      Theme,
      { theme: "dark" },
      createElement(Aspect, props, createElement(Text, null, "frame")),
    ),
  )) as TakumiNode;
}

function boxOf(node: TakumiNode): TakumiNode | undefined {
  return findNode(
    node,
    (candidate) => candidate.style?.aspectRatio !== undefined,
  );
}

describe("Aspect", () => {
  it("fromJsx sizes the box with aspectRatio without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderAspect(2);
    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toContain("frame");
    const box = boxOf(node);
    expect(box?.style).toMatchObject({
      display: "flex",
      flexDirection: "column",
      width: "100%",
      aspectRatio: 2,
    });
    expect(box?.style?.boxShadow).toBeUndefined();
  });

  it("defaults to a square ratio and replaces a non-positive ratio", async () => {
    expect(globalThis.document).toBeUndefined();
    expect(boxOf(await renderAspect())?.style?.aspectRatio).toBe(1);
    expect(boxOf(await renderAspect(0))?.style?.aspectRatio).toBe(1);
    expect(boxOf(await renderAspect(Number.NaN))?.style?.aspectRatio).toBe(1);
  });

  it("stays Takumi-safe: div plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function Aspect");
    expect(SOURCE).toContain("children?: ReactNode");
    expect(SOURCE).toContain("readonly ratio?: number");
    expect(SOURCE).toContain("aspectRatio:");
    expect(SOURCE).not.toContain("paddingBottom");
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
