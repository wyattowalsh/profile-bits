import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderMusicbrainzArtistSvg } from "./render.js";
import { artistViewModel, NO_ARTIST } from "./view-model.js";
import { ArtistWidget } from "./widget.js";

const dir = dirname(fileURLToPath(import.meta.url));
const MBID = "5b11f4ce-a62d-471e-81fc-a69a8278c7da";
type TakumiNode = {
  type: string;
  text?: string;
  src?: string;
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

describe("musicbrainz-artist render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(readFileSync(join(dir, "widget.tsx"), "utf8")).toContain("Image");
    expect(readFileSync(join(dir, "view-model.ts"), "utf8")).toContain(
      "musicbrainz/payload.ts",
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { artist: { id: MBID, name: "Nirvana", type: "Group" } };
    const node = (await fromJsx(
      createElement(ArtistWidget, artistViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Nirvana", "Group"]),
    );
    const svg = await renderMusicbrainzArtistSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when the artist is omitted", async () => {
    const node = (await fromJsx(
      createElement(ArtistWidget, artistViewModel({})),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_ARTIST);
    const svg = await renderMusicbrainzArtistSvg({ payload: {} });
    expect(svg).toMatch(/height="160"/);
  });
});
