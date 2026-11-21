import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Flag, type FlagProps } from "./Flag.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  src?: string;
  width?: number;
  height?: number;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Flag.tsx"),
  "utf8",
);

const FLAG_SRC = "data:image/png;base64,xx";
const FLAG_FALLBACK = "\u25CF";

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

function flagProps(input: FlagProps = {}): FlagProps {
  const props: FlagProps = {};
  if (input.mark !== undefined) {
    props.mark = input.mark;
  }
  if (input.src !== undefined) {
    props.src = input.src;
  }
  if (input.alt !== undefined) {
    props.alt = input.alt;
  }
  if (input.size !== undefined) {
    props.size = input.size;
  }
  return props;
}

async function renderFlag(
  input: FlagProps = {},
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(Theme, { theme }, createElement(Flag, flagProps(input))),
  )) as TakumiNode;
}

describe("Flag", () => {
  it("fromJsx shows a short text mark without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderFlag({ mark: "US" });

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toContain("US");
    const mark = findNode(node, (candidate) => candidate.text === "US");
    expect(mark?.style).toMatchObject({
      color: DARK_THEME.text,
      fontFamily: DARK_THEME.font,
      fontSize: 12,
      fontWeight: 600,
    });
    expect(
      findNode(node, (candidate) => candidate.type === "image"),
    ).toBeUndefined();
    expect(mark?.style?.boxShadow).toBeUndefined();
  });

  it("fromJsx uses img when src is set", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderFlag({
      mark: "JP",
      src: FLAG_SRC,
      alt: "Japan",
      size: 18,
    });
    const image = findNode(node, (candidate) => candidate.type === "image");
    expect(image).toBeDefined();
    expect(image?.src).toBe(FLAG_SRC);
    expect(image?.width).toBe(18);
    expect(image?.height).toBe(18);
    expect(image?.style).toMatchObject({
      width: 18,
      height: 18,
      borderRadius: 2,
      borderWidth: 1,
      borderColor: DARK_THEME.border,
    });
    expect(image?.style?.borderRadius).not.toBe(9);
    expect(image?.style?.objectFit).toBeUndefined();
    expect(collectTexts(node)).not.toContain("JP");
  });

  it("treats an empty src as the text mark", async () => {
    const node = await renderFlag({ mark: "DE", src: "" });
    expect(
      findNode(node, (candidate) => candidate.type === "image"),
    ).toBeUndefined();
    expect(collectTexts(node)).toContain("DE");
  });

  it("falls back when the text mark is blank", async () => {
    expect(collectTexts(await renderFlag({ mark: "  " }))).toContain(
      FLAG_FALLBACK,
    );
    expect(collectTexts(await renderFlag())).toContain(FLAG_FALLBACK);
  });

  it("reads the text mark from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderFlag({ mark: "FR" }, "light");
    const mark = findNode(node, (candidate) => candidate.text === "FR");
    expect(mark?.style?.color).toBe(LIGHT_THEME.text);
    expect(mark?.style?.fontFamily).toBe(LIGHT_THEME.font);
  });

  it("stays Takumi-safe: span or img, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function Flag");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("<img");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("size / 2");
    expect(SOURCE).not.toContain("objectFit");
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
