import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderKitsuUserSvg } from "./render.js";
import { NO_USER, userViewModel } from "./view-model.js";
import { UserWidget } from "./widget.js";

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

describe("kitsu-user render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(readFileSync(join(dir, "widget.tsx"), "utf8")).toContain("Stat");
    expect(readFileSync(join(dir, "view-model.ts"), "utf8")).toContain(
      "kitsu/payload.ts",
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = { user: { id: "9", name: "josh", followersCount: 0 } };
    const node = (await fromJsx(
      createElement(UserWidget, userViewModel(payload)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(
      expect.arrayContaining(["josh", "Followers", "0"]),
    );
    const svg = await renderKitsuUserSvg({ payload, theme: "dark" });
    expect(svg).toMatch(/width="480"/);
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card when stats are omitted", async () => {
    const node = (await fromJsx(
      createElement(
        UserWidget,
        userViewModel({ user: { id: "9", name: "josh" } }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_USER);
    const svg = await renderKitsuUserSvg({
      payload: { user: { id: "9", name: "josh" } },
    });
    expect(svg).toMatch(/height="160"/);
  });
});
