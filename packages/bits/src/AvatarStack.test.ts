import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { AvatarStack } from "./AvatarStack.js";
import { Text } from "./Text.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  src?: string;
  width?: number;
  height?: number;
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
  join(dirname(fileURLToPath(import.meta.url)), "AvatarStack.tsx"),
  "utf8",
);

const SRC_A = "https://example.com/a.png";
const SRC_B = "https://example.com/b.png";

describe("AvatarStack", () => {
  it("reserves the last capped source slot for the overflow count", async () => {
    const srcs = [SRC_A, SRC_B, SRC_A, SRC_B, " "];
    const capped = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(AvatarStack, { srcs, max: 3 }),
      ),
    )) as TakumiNode;
    expect(findAll(capped, (item) => item.type === "image")).toHaveLength(2);
    expect(collectTexts(capped)).toEqual(["+2"]);

    const single = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(AvatarStack, { srcs, max: 1 }),
      ),
    )) as TakumiNode;
    expect(findAll(single, (item) => item.type === "image")).toHaveLength(0);
    expect(collectTexts(single)).toEqual(["+4"]);

    const empty = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(AvatarStack, { srcs: [] }),
      ),
    )) as TakumiNode;
    expect(collectTexts(empty)).toEqual(["\u2588"]);
  });

  it("fromJsx overlaps src images without document or HTTP", async () => {
    expect(globalThis.document).toBeUndefined();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(AvatarStack, { srcs: [SRC_A, SRC_B] }),
      ),
    )) as TakumiNode;

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(node.type === "container" || node.type === "image").toBe(true);
    const images = findAll(node, (candidate) => candidate.type === "image");
    expect(images).toHaveLength(2);
    expect(images[0]).toMatchObject({
      src: SRC_A,
      width: 36,
      height: 36,
    });
    expect(images[0]?.style).toMatchObject({
      width: 36,
      height: 36,
      borderRadius: 18,
      borderWidth: 2,
      borderColor: DARK_THEME.card,
    });
    expect(images[0]?.style?.marginLeft).toBeUndefined();
    expect(images[1]).toMatchObject({ src: SRC_B, width: 36, height: 36 });
    expect(images[1]?.style?.marginLeft).toBe(-12);
    expect(images[1]?.style?.borderRadius).toBe(18);
    fetchSpy.mockRestore();
  });

  it("overlaps children and lets srcs replace those children", async () => {
    expect(globalThis.document).toBeUndefined();
    const stacked = (await fromJsx(
      createElement(
        Theme,
        { theme: "dark" },
        createElement(
          AvatarStack,
          null,
          createElement(Text, null, "Ada"),
          createElement(Text, null, "Grace"),
        ),
      ),
    )) as TakumiNode;

    expect(collectTexts(stacked)).toEqual(["Ada", "Grace"]);
    const overlaps = findAll(
      stacked,
      (candidate) => candidate.style?.marginLeft === -12,
    );
    expect(overlaps).toHaveLength(1);

    const replaced = (await fromJsx(
      createElement(
        Theme,
        { theme: "light" },
        createElement(
          AvatarStack,
          { srcs: [SRC_A, SRC_B], size: 24 },
          createElement(Text, null, "hidden"),
        ),
      ),
    )) as TakumiNode;

    expect(collectTexts(replaced)).not.toContain("hidden");
    const images = findAll(replaced, (candidate) => candidate.type === "image");
    expect(images).toHaveLength(2);
    expect(images[0]?.width).toBe(24);
    expect(images[0]?.style).toMatchObject({
      width: 24,
      height: 24,
      borderRadius: 12,
      borderColor: LIGHT_THEME.card,
    });
    expect(images[0]?.style?.marginLeft).toBeUndefined();
    expect(images[1]?.style?.marginLeft).toBe(-8);
    expect(images[0]?.style?.borderColor).not.toBe(DARK_THEME.card);
  });

  it("is an overlapping stack of children or srcs, not one Avatar", () => {
    expect(SOURCE).toContain("export function AvatarStack");
    expect(SOURCE).toContain("children?");
    expect(SOURCE).toContain("srcs?");
    expect(SOURCE).toContain("<img");
    expect(SOURCE).toContain("marginLeft");
    expect(SOURCE).not.toContain('from "./Avatar.js"');
  });

  it("stays Takumi-safe: div and img plus tw/style, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("<img");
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
