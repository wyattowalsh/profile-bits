import { describe, expect, it, vi } from "vitest";
import { renderProjectSvg } from "./render.js";

const DUMP = {
  project: {
    info: {
      name: "requests",
      version: "2.32.3",
      summary: "Python HTTP for Humans.",
      yanked: false,
    },
  },
};

describe("renderProjectSvg", () => {
  it("emits a 480×160 baked-still svg without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const svg = await renderProjectSvg({ payload: DUMP });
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
    const svg = await renderProjectSvg({ payload: { user: "requests" } });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
  });

  it("renders yanked false", async () => {
    const svg = await renderProjectSvg({
      payload: { project: { info: { name: "requests", yanked: false } } },
    });
    expect(svg).toMatch(/<svg\b/);
  });
});
