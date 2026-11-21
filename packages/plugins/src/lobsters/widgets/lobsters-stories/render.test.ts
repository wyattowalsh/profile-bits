import { describe, expect, it, vi } from "vitest";
import { renderStoriesSvg } from "./render.js";

describe("renderStoriesSvg", () => {
  it("emits a 480×160 list svg without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const svg = await renderStoriesSvg({
      payload: {
        stories: [
          { title: "One", score: 2 },
          { title: "Two", score: 0 },
        ],
      },
    });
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

  it("renders a single-story quote", async () => {
    const svg = await renderStoriesSvg({
      payload: {
        stories: [
          { title: "ACK", description_plain: "Breaking things.", score: 1 },
        ],
      },
    });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
  });

  it("renders the empty card", async () => {
    const svg = await renderStoriesSvg({ payload: { username: "jcs" } });
    expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
    expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
  });
});
