import { describe, expect, it, vi } from "vitest";
import { renderKataSvg } from "./render.js";

const DUMP = {
  username: "some_user",
  ranks: {
    overall: { rank: -3, name: "3 kyu", score: 2116 },
    languages: {
      javascript: { rank: -3, name: "3 kyu", score: 1819 },
      ruby: { rank: -4, name: "4 kyu", score: 1005 },
    },
  },
};

describe("renderKataSvg", () => {
  it("emits a 480×160 baked-still svg without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const svg = await renderKataSvg({ payload: DUMP });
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
    const svg = await renderKataSvg({ payload: { honor: 1 } });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
  });

  it("renders an 8 kyu rating of 0", async () => {
    const svg = await renderKataSvg({
      payload: { ranks: { overall: { rank: -8, name: "8 kyu" } } },
    });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
  });
});
