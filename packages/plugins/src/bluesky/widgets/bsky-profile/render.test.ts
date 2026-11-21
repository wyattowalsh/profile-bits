import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderProfileSvg } from "./render.js";
import { NO_PROFILE, profileViewModel } from "./view-model.js";
import { ProfileWidget } from "./widget.js";

const WIDGET_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "widget.tsx"),
  "utf8",
);

type TakumiNode = {
  type: string;
  src?: string;
  text?: string;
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

const AVATAR =
  "https://cdn.bsky.app/img/avatar/plain/did:plc:example/avatar.jpg";

describe("bsky-profile render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Image");
    expect(WIDGET_SOURCE).toContain("Stat");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      profile: {
        handle: "alice.bsky.social",
        displayName: "Alice",
        followersCount: 3,
        followsCount: 1,
        postsCount: 0,
      },
    };
    const node = (await fromJsx(
      createElement(ProfileWidget, profileViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining([
        "Alice",
        "alice.bsky.social",
        "Followers",
        "3",
        "Follows",
        "1",
        "Posts",
        "0",
      ]),
    );
    const svg = await renderProfileSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the avatar with Image and the empty card without a profile", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(ProfileWidget, {
        empty: false,
        title: "Alice",
        handle: "alice.bsky.social",
        avatarUrl: AVATAR,
        stats: [{ label: "Posts", value: 0 }],
      }),
    )) as TakumiNode;
    expect(findNode(node, (candidate) => candidate.type === "image")?.src).toBe(
      AVATAR,
    );
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Alice", "Posts", "0"]),
    );
    const emptyPayload = { profile: { did: "did:plc:x" } };
    const emptyNode = (await fromJsx(
      createElement(ProfileWidget, profileViewModel(emptyPayload)),
    )) as TakumiNode;
    expect(collectTexts(emptyNode)).toContain(NO_PROFILE);
    const svg = await renderProfileSvg({ payload: emptyPayload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
