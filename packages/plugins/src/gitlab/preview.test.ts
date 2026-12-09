import { fromJsx } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { gitlabPreviewElement, gitlabPreviewNode } from "./preview.js";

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

const DUMP = {
  user: { id: 7, username: "gitlab-org", name: "GitLab" },
  projects: [{ id: 3, name: "API", starCount: 2 }],
  events: [{ createdAt: "2026-03-15T12:00:00.000Z" }],
};

describe("gitlab preview", () => {
  it("previews projects and activity without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const projects = (await fromJsx(
      gitlabPreviewElement({ payload: DUMP, theme: "dark" }),
    )) as TakumiNode;
    expect(collectTexts(projects)).toEqual(
      expect.arrayContaining(["API", "2"]),
    );
    const activity = (await gitlabPreviewNode({
      widget: "gitlab-activity",
      payload: DUMP,
    })) as TakumiNode;
    expect(collectTexts(activity)).toEqual(
      expect.arrayContaining(["March 2026", "15"]),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
