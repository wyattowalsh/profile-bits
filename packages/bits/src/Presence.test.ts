import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK_THEME, fromJsx, LIGHT_THEME } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Presence, type PresenceStatus } from "./Presence.js";
import { Theme } from "./Theme.js";

type TakumiNode = {
  type: string;
  text?: string;
  style?: Record<string, unknown>;
  children?: TakumiNode[];
};

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "Presence.tsx"),
  "utf8",
);

const PRESENCE_MARK = "\u25CF";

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

function presenceProps(status?: PresenceStatus): { status?: PresenceStatus } {
  if (status === undefined) {
    return {};
  }
  return { status };
}

async function renderPresence(
  status?: PresenceStatus,
  theme: "dark" | "light" = "dark",
): Promise<TakumiNode> {
  return (await fromJsx(
    createElement(
      Theme,
      { theme },
      createElement(Presence, presenceProps(status)),
    ),
  )) as TakumiNode;
}

function dot(node: TakumiNode): TakumiNode | undefined {
  return findNode(
    node,
    (candidate) =>
      candidate.style?.width === 8 && candidate.style?.height === 8,
  );
}

describe("Presence", () => {
  it("fromJsx draws a small rounded status dot without document", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderPresence("online");

    expect(node.type === "container" || node.type === "text").toBe(true);
    expect(collectTexts(node)).toContain(PRESENCE_MARK);
    expect(dot(node)?.style).toMatchObject({
      display: "flex",
      width: 8,
      height: 8,
      borderRadius: 999,
      backgroundColor: DARK_THEME.accent,
      color: DARK_THEME.accent,
      fontFamily: DARK_THEME.font,
      fontSize: 8,
      lineHeight: 1,
    });
    expect(dot(node)?.style?.borderRadius).not.toBe(4);
    expect(dot(node)?.style?.boxShadow).toBeUndefined();
  });

  it("maps away, offline, and the default to theme roles", async () => {
    expect(dot(await renderPresence("away"))?.style?.backgroundColor).toBe(
      DARK_THEME.muted,
    );
    expect(dot(await renderPresence("offline"))?.style?.backgroundColor).toBe(
      DARK_THEME.border,
    );
    expect(dot(await renderPresence())?.style?.backgroundColor).toBe(
      DARK_THEME.border,
    );
  });

  it("reads the online dot from light theme context", async () => {
    expect(globalThis.document).toBeUndefined();
    const node = await renderPresence("online", "light");
    expect(dot(node)?.style?.backgroundColor).toBe(LIGHT_THEME.accent);
    expect(dot(node)?.style?.fontFamily).toBe(LIGHT_THEME.font);
  });

  it("stays Takumi-safe: a rounded div, no react-dom, document, or HTTP", () => {
    expect(SOURCE).toContain("export function Presence");
    expect(SOURCE).toContain("useBitTheme");
    expect(SOURCE).toContain("<div");
    expect(SOURCE).toContain("tw=");
    expect(SOURCE).toContain("style={{");
    expect(SOURCE).toContain("borderRadius: 999");
    expect(SOURCE).not.toContain("<img");
    expect(SOURCE).not.toContain("size / 2");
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
