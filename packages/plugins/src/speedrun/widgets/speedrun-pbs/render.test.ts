import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderSpeedrunPbsSvg } from "./render.js";
import { NO_PBS, pbsViewModel } from "./view-model.js";
import { PbsWidget } from "./widget.js";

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

describe("speedrun-pbs render", () => {
  it("renders a 480x160 table from an inline dump without fetching", async () => {
    expect(readFileSync(join(dir, "widget.tsx"), "utf8")).toContain("Table");
    expect(readFileSync(join(dir, "view-model.ts"), "utf8")).toContain(
      "speedrun/payload.ts",
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = {
      pbs: [{ game: "Ocarina", category: "Any%", place: 0, timeSeconds: 0 }],
    };
    const node = (await fromJsx(
      createElement(PbsWidget, pbsViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["Ocarina", "Any%", "0:00", "0"]),
    );
    const svg = await renderSpeedrunPbsSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when personal bests are omitted", async () => {
    const node = (await fromJsx(
      createElement(PbsWidget, pbsViewModel({ pbs: [] })),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_PBS);
    const svg = await renderSpeedrunPbsSvg({ payload: { pbs: [] } });
    expect(svg).toMatch(/height="160"/);
  });
});
