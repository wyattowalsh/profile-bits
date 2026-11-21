import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import {
  musicbrainzPreviewElement,
  musicbrainzPreviewNode,
} from "./preview.js";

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

const MBID = "5b11f4ce-a62d-471e-81fc-a69a8278c7da";
const DUMP = {
  artist: { id: MBID, name: "Nirvana", type: "Group" },
  releases: [{ title: "Bleach", date: "1989" }],
};

describe("musicbrainz preview", () => {
  it("previews the default artist card and the releases card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const artist = (await fromJsx(
      musicbrainzPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(artist)).toEqual(
      expect.arrayContaining(["Nirvana", "Group"]),
    );
    const releases = (await musicbrainzPreviewNode({
      widget: "musicbrainz-releases",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(releases)).toEqual(
      expect.arrayContaining(["Bleach", "1989"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
