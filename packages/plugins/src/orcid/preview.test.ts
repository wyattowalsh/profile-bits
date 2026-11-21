import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { orcidPreviewElement, orcidPreviewNode } from "./preview.js";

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
  person: { orcid: "0000-0002-1825-0097", name: "Josiah Carberry" },
  works: [{ title: "A system", year: "2012", type: "journal-article" }],
};

describe("orcid preview", () => {
  it("previews the default person card and the works card without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const person = (await fromJsx(
      orcidPreviewElement({ payload: DUMP }),
    )) as TakumiNode;
    expect(collectTexts(person)).toEqual(
      expect.arrayContaining(["Name", "Josiah Carberry", "Works", "1"]),
    );
    const works = (await orcidPreviewNode({
      widget: "orcid-works",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(works)).toEqual(
      expect.arrayContaining(["A system", "2012", "journal-article"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
