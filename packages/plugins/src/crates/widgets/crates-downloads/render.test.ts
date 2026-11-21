import { describe, expect, it, vi } from "vitest";
import { renderDownloadsSvg } from "./render.js";

const DUMP = {
  crate: { name: "serde", downloads: 200 },
  versions: [{ downloads: 20 }, { downloads: 0 }],
};

describe("renderDownloadsSvg", () => {
  it("emits a 480×160 baked-still svg without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const svg = await renderDownloadsSvg({ payload: DUMP });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
    expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
    expect(svg).not.toMatch(/<text[\s>]/i);
    expect(svg).not.toMatch(/<style[\s>]/i);
    expect(svg).not.toContain("@keyframes");
    expect(svg).not.toMatch(/<(animate|animateTransform|animateMotion|set)\b/i);
    expect(svg).not.toMatch(/<foreignObject[\s>]/i);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders the empty card", async () => {
    const svg = await renderDownloadsSvg({
      payload: { crate: { name: "serde" } },
    });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
  });

  it("renders a zero download point", async () => {
    const svg = await renderDownloadsSvg({
      payload: { crate: { name: "serde" }, versions: [{ downloads: 0 }] },
    });
    expect(svg).toMatch(/<svg\b/);
  });
});
