import { describe, expect, it, vi } from "vitest";
import { renderDownloadsSvg } from "./render.js";

const DUMP = {
  package: "requests",
  recent: { data: { last_day: 10, last_week: 0, last_month: 80 } },
  project: { info: { name: "requests" } },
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
      payload: { project: { info: { name: "requests" } } },
    });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
  });

  it("renders a zero download point", async () => {
    const svg = await renderDownloadsSvg({
      payload: { recent: { data: { last_day: 0 }, package: "requests" } },
    });
    expect(svg).toMatch(/<svg\b/);
  });
});
