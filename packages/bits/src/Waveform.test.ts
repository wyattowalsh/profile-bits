import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Theme } from "./Theme.js";
import { Waveform } from "./Waveform.js";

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
  join(dirname(fileURLToPath(import.meta.url)), "Waveform.tsx"),
  "utf8",
);

async function renderWaveform(
  values: readonly number[],
  theme: "dark" | "light" = "dark",
  extra?: { height?: number; gap?: number },
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(
      Theme,
      { theme },
      createElement(Waveform, { values, ...extra }),
    ),
  )) as TakumiNode;
}

function bars(node: TakumiNode, fill: string): TakumiNode[] {
  return findAll(
    node,
    (candidate) =>
      candidate.style?.backgroundColor === fill &&
      candidate.style?.flexGrow === 1,
  );
}

describe("Waveform", () => {
  it("fromJsx draws vertical bars from numbers without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderWaveform([1, 4, 2], "dark", {
      height: 40,
      gap: 2,
    });
    expect(node.type === "container" || node.type === "text").toBe(true);
    const track = findNode(
      node,
      (candidate) => candidate.style?.alignItems === "flex-end",
    );
    expect(track?.style).toMatchObject({
      display: "flex",
      flexDirection: "row",
      alignItems: "flex-end",
      width: "100%",
      height: 40,
      gap: 2,
    });
    expect(
      bars(node, DARK_THEME.accent).map((bar) => bar.style?.height),
    ).toEqual([10, 40, 20]);
    expect(track?.style?.boxShadow).toBeUndefined();
  });

  it("uses absolute samples and a one-pixel floor for empty peaks", async () => {
    expect(globalThis.document).toBeUndefined();
    const signed = await renderWaveform([-2, 4], "dark", { height: 40 });
    expect(
      bars(signed, DARK_THEME.accent).map((bar) => bar.style?.height),
    ).toEqual([20, 40]);
    const flat = await renderWaveform([0, Number.NaN], "dark", { height: 40 });
    expect(
      bars(flat, DARK_THEME.accent).map((bar) => bar.style?.height),
    ).toEqual([1, 1]);
    const empty = await renderWaveform([]);
    expect(
      findNode(empty, (candidate) => candidate.style?.alignItems === "flex-end")
        ?.style?.height,
    ).toBe(32);
  });

  it("reads bar fill from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderWaveform([1, 2], "light", { height: 20 });
    expect(bars(node, LIGHT_THEME.accent)).toHaveLength(2);
    expect(bars(node, LIGHT_THEME.accent)[0]?.style?.backgroundColor).toBe(
      LIGHT_THEME.accent,
    );
  });

  it("stays Takumi-safe: div plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function Waveform");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("readonly values: readonly number[]");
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
