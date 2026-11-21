import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderProjectsSvg } from "./render.js";
import { NO_PROJECTS, projectsViewModel } from "./view-model.js";
import { ProjectsWidget } from "./widget.js";

const WIDGET_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "widget.tsx"),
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

describe("gitlab-projects render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("List");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { projects: [{ id: 1, name: "API", starCount: 0 }] };
    const node = (await fromJsx(
      createElement(ProjectsWidget, projectsViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(expect.arrayContaining(["API", "0"]));
    const svg = await renderProjectsSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty sentence when projects are omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(ProjectsWidget, projectsViewModel({})),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_PROJECTS);
    const svg = await renderProjectsSvg({ payload: {} });
    expect(svg).toMatch(/width="480"/);
    expect(svg).not.toMatch(/>0</);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
