import { CARD_HEIGHT, CARD_WIDTH } from "@profile-bits/renderer";
import { describe, expect, it, vi } from "vitest";
import { renderDownloadsSvg } from "./render.js";

describe("npm-downloads render", () => {
  it("renders a 480x160 svg without HTTP", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const svg = await renderDownloadsSvg({
      payload: {
        downloads: {
          downloads: [
            { day: "2026-10-01", downloads: 2 },
            { day: "2026-10-02", downloads: 0 },
          ],
        },
      },
    });
    expect(svg).toMatch(/<svg\b/);
    expect(svg).toMatch(new RegExp(`\\b${CARD_WIDTH}\\b`));
    expect(svg).toMatch(new RegExp(`\\b${CARD_HEIGHT}\\b`));
    expect(CARD_WIDTH).toBe(480);
    expect(CARD_HEIGHT).toBe(160);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
