import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderSourcehutReposSvg } from "./render.js";
import { NO_REPOS, sourcehutReposViewModel } from "./view-model.js";
import { SourcehutReposWidget } from "./widget.js";

const WIDGET_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "widget.tsx"),
  "utf8",
);
const VIEW_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "view-model.ts"),
  "utf8",
);

type TakumiNode = {
  type: string;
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

describe("sourcehut-repos render", () => {
  it("renders a 480x160 list from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("<Theme");
    expect(WIDGET_SOURCE).toContain("<Frame>");
    expect(WIDGET_SOURCE).toContain("List");
    expect(VIEW_SOURCE).toContain("sourcehut/payload.ts");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      repositories: [{ name: "sourcehut", description: "the forge" }],
    };
    const node = (await fromJsx(
      createElement(SourcehutReposWidget, sourcehutReposViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["sourcehut", "the forge"]),
    );
    const svg = await renderSourcehutReposSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty sentence when repos are omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(
        SourcehutReposWidget,
        sourcehutReposViewModel({ repositories: [] }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_REPOS);
    const svg = await renderSourcehutReposSvg({
      payload: { repositories: [] },
    });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
