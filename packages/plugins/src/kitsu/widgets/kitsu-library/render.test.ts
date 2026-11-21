import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderKitsuLibrarySvg } from "./render.js";
import { libraryViewModel, NO_LIBRARY } from "./view-model.js";
import { LibraryWidget } from "./widget.js";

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

describe("kitsu-library render", () => {
  it("renders a 480x160 pie from an inline dump without fetching", async () => {
    expect(readFileSync(join(dir, "widget.tsx"), "utf8")).toContain("Pie");
    expect(readFileSync(join(dir, "view-model.ts"), "utf8")).toContain(
      "kitsu/payload.ts",
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { entries: [{ status: "completed" }] };
    const node = (await fromJsx(
      createElement(LibraryWidget, libraryViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain("Completed");
    const svg = await renderKitsuLibrarySvg({ payload, theme: "dark" });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when the library is omitted", async () => {
    const node = (await fromJsx(
      createElement(LibraryWidget, libraryViewModel({ entries: [] })),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_LIBRARY);
    const svg = await renderKitsuLibrarySvg({ payload: { entries: [] } });
    expect(svg).toMatch(/height="160"/);
  });
});
