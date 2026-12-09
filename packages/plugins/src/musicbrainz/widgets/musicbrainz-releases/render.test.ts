import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderMusicbrainzReleasesSvg } from "./render.js";
import { NO_RELEASES, releasesViewModel } from "./view-model.js";
import { ReleasesWidget } from "./widget.js";

const dir = dirname(fileURLToPath(import.meta.url));
type TakumiNode = { type: string; text?: string; children?: TakumiNode[] };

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

describe("musicbrainz-releases render", () => {
  it("renders a 480x160 list from an inline dump without fetching", async () => {
    expect(readFileSync(join(dir, "widget.tsx"), "utf8")).toContain("List");
    expect(readFileSync(join(dir, "view-model.ts"), "utf8")).toContain(
      "musicbrainz/payload.ts",
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { releases: [{ title: "Bleach", date: "1989" }] };
    const node = (await fromJsx(
      createElement(ReleasesWidget, releasesViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Bleach", "1989"]),
    );
    const svg = await renderMusicbrainzReleasesSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when releases are omitted", async () => {
    const node = (await fromJsx(
      createElement(ReleasesWidget, releasesViewModel({ releases: [] })),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_RELEASES);
    const svg = await renderMusicbrainzReleasesSvg({
      payload: { releases: [] },
    });
    expect(svg).toMatch(/height="160"/);
  });
});
