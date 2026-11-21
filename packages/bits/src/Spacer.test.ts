import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Spacer } from "./Spacer.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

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
  join(dirname(fileURLToPath(import.meta.url)), "Spacer.tsx"),
  "utf8",
);

async function renderSpacer(height: number): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme: "dark" }, createElement(Spacer, { height })),
  )) as TakumiNode;
}

describe("Spacer", () => {
  it("fromJsx reserves a numeric height without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderSpacer(16);
    expect(node.type === "container" || node.type === "text").toBe(true);
    const spacer = findNode(
      node,
      (candidate) => candidate.style?.height === 16,
    );
    expect(spacer?.style).toMatchObject({
      display: "flex",
      width: "100%",
      height: 16,
      overflow: "hidden",
    });
    expect(spacer?.style?.boxShadow).toBeUndefined();
  });

  it("clamps a non-finite height to zero", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderSpacer(Number.NaN);
    const spacer = findNode(
      node,
      (candidate) => candidate.style?.fontSize === 0,
    );
    expect(spacer?.style?.height).toBe(0);
  });

  it("stays Takumi-safe: div plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function Spacer");
    expect(SOURCE).toContain("readonly height: number");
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
    expect(SOURCE).not.toMatch(/margin/i);
  });
});
