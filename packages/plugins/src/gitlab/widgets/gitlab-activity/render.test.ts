import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderActivitySvg } from "./render.js";
import { activityViewModel, NO_ACTIVITY } from "./view-model.js";
import { ActivityWidget } from "./widget.js";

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

describe("gitlab-activity render", () => {
  it("renders a 480x160 calendar from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Calendar");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { events: [{ createdAt: "2026-03-15T12:00:00.000Z" }] };
    const node = (await fromJsx(
      createElement(ActivityWidget, activityViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["March 2026", "15"]),
    );
    const svg = await renderActivitySvg({ payload, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty sentence when events are omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(ActivityWidget, activityViewModel({})),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_ACTIVITY);
    const svg = await renderActivitySvg({ payload: {} });
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
