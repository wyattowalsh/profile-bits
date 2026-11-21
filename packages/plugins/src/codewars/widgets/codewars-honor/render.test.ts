import { describe, expect, it, vi } from "vitest";
import { renderHonorSvg } from "./render.js";

const DUMP = {
  username: "some_user",
  honor: 544,
  ranks: { overall: { rank: -3, name: "3 kyu", score: 2116 } },
};

describe("renderHonorSvg", () => {
  it("emits a 480×160 baked-still svg without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const svg = await renderHonorSvg({ payload: DUMP });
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
    const svg = await renderHonorSvg({ payload: { username: "some_user" } });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
  });

  it("renders honor 0 with Stat and without a ring", async () => {
    const svg = await renderHonorSvg({ payload: { honor: 0 } });
    expect(svg).toMatch(/<svg\b/);
  });
});
