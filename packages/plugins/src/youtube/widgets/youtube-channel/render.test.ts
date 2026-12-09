import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fromJsx } from "@profile-bits/renderer";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderChannelSvg } from "./render.js";
import { channelViewModel, NO_CHANNEL } from "./view-model.js";
import { ChannelWidget } from "./widget.js";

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

const PAYLOAD = {
  channel: {
    title: "Bits",
    thumbnailUrl: "https://i.ytimg.com/a.jpg",
    subscriberCount: 0,
  },
  uploadValues: [0, 1],
};

describe("youtube-channel render", () => {
  it("renders a 480x160 card from an inline dump without fetching", async () => {
    expect(WIDGET_SOURCE).not.toMatch(/\bfetch\s*\(/);
    expect(WIDGET_SOURCE).toContain("Image");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(ChannelWidget, channelViewModel(PAYLOAD)),
    )) as TakumiNode;
    expect(collectTexts(node)).toEqual(expect.arrayContaining(["Bits"]));
    const svg = await renderChannelSvg({ payload: PAYLOAD, theme: "dark" });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty sentence when the field is omitted", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const node = (await fromJsx(
      createElement(
        ChannelWidget,
        channelViewModel({ channel: { title: "Bits" } }),
      ),
    )) as TakumiNode;
    expect(collectTexts(node)).toContain(NO_CHANNEL);
    const svg = await renderChannelSvg({
      payload: { channel: { title: "Bits" } },
    });
    expect(svg).toMatch(/height="160"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
