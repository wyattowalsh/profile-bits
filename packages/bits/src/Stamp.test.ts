import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { Stamp, type StampProps } from "./Stamp.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Stamp.tsx"),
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

function stampProps(value: string, timezone?: string): StampProps {
  if (timezone === undefined) {
    return { value };
  }
  return { value, timezone };
}

async function renderStamp(
  value: string,
  theme: "dark" | "light" = "dark",
  timezone?: string,
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(
      Theme,
      { theme },
      createElement(Stamp, stampProps(value, timezone)),
    ),
  )) as TakumiNode;
}

describe("Stamp", () => {
  it("formats a compact date string in UTC without HTTP", async () => {
    expect(globalThis.document).toBeUndefined();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = await renderStamp("2026-08-16T11:00:00.000Z");

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(collectTexts(node)).toContain("2026-08-16");
    expect(collectTexts(node)).not.toContain("2026-08-16 11:00");
    const label = findNode(
      node,
      (candidate) => candidate.text === "2026-08-16",
    );
    expect(label?.style).toMatchObject({
      color: DARK_THEME.muted,
      fontFamily: DARK_THEME.font,
      fontSize: 12,
      fontWeight: 400,
    });
    expect(label?.style?.boxShadow).toBeUndefined();
    fetchSpy.mockRestore();
  });

  it("shifts the calendar day when the timezone crosses midnight", async () => {
    const node = await renderStamp(
      "2026-08-16T02:00:00.000Z",
      "dark",
      "America/New_York",
    );
    expect(collectTexts(node)).toContain("2026-08-15");
  });

  it("renders an unparseable provided string as-is", async () => {
    const node = await renderStamp("not-a-date");
    expect(collectTexts(node)).toContain("not-a-date");
  });

  it("falls back to UTC when the timezone is not IANA", async () => {
    const node = await renderStamp(
      "2026-08-16T11:00:00.000Z",
      "dark",
      "Not/AZone",
    );
    expect(collectTexts(node)).toContain("2026-08-16");
  });

  it("reads muted ink from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderStamp("2026-08-16T11:00:00.000Z", "light");
    const label = findNode(
      node,
      (candidate) => candidate.text === "2026-08-16",
    );
    expect(label?.style?.color).toBe(LIGHT_THEME.muted);
    expect(label?.style?.fontFamily).toBe(LIGHT_THEME.font);
  });

  it("stays Takumi-safe: span chrome, no react-dom, document, useEffect, or fetch", () => {
    expect(SOURCE).toContain("export function Stamp");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("<span");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).not.toContain("react-dom");
    expect(SOURCE).not.toContain("useEffect");
    expect(SOURCE).not.toContain("createPortal");
    expect(SOURCE).not.toContain("document");
    expect(SOURCE).not.toContain("480");
    expect(SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(SOURCE).not.toContain("http://");
    expect(SOURCE).not.toContain("https://");
    expect(SOURCE).not.toMatch(/<canvas|<svg|<table/i);
    expect(SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(SOURCE).not.toMatch(/(?:^|[^!=<>])=\s*undefined\b/);
  });
});
