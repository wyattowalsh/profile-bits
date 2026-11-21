import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { launchpadPreviewElement, launchpadPreviewNode } from "./preview.js";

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

const DUMP = {
  person: { name: "sabdfl", displayName: "Mark", karma: 12 },
  ppas: [{ name: "ppa", displayName: "Ubuntu" }],
};

describe("launchpad preview", () => {
  it("previews the default user card and the PPA card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const user = (await fromJsx(
      launchpadPreviewElement({ payload: DUMP }),
    )) as TakumiNode;
    expect(collectTexts(user)).toEqual(
      expect.arrayContaining(["Name", "Mark", "Karma", "12"]),
    );
    const ppas = (await launchpadPreviewNode({
      widget: "launchpad-ppas",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(ppas)).toContain("Ubuntu");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
