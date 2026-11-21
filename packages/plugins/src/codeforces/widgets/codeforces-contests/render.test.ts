import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderContestsSvg } from "./render.js";
import { contestsViewModel, NO_CONTESTS } from "./view-model.js";
import { ContestsWidget } from "./widget.js";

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

const MARCH_15 = Math.floor(Date.UTC(2026, 2, 15, 12) / 1000);

const DUMP = {
  contests: [
    {
      contestId: 1,
      contestName: "Round 1",
      rank: 1,
      ratingUpdateTimeSeconds: MARCH_15,
    },
  ],
};

describe("codeforces-contests render", () => {
  it("renders rank and the contest month at 480x160 without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Rank");
    expect(WIDGET_SOURCE).toContain("Calendar");
    expect(VIEW_SOURCE).toContain("codeforces/payload.ts");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(ContestsWidget, contestsViewModel(DUMP)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["1st", "Round 1", "March 2026", "15"]),
    );
    const svg = await renderContestsSvg({ payload: DUMP, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when contests are missing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { contests: [] };
    const node = (await fromJsx(
      createElement(ContestsWidget, contestsViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_CONTESTS);
    const svg = await renderContestsSvg({ payload });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
