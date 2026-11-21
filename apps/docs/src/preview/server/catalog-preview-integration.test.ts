import { afterEach, expect, it, vi } from "vitest";
import { PREVIEW_WIDGET_IDS, pluginForWidget } from "../types";
import { renderPreview } from "./render-preview";

afterEach(() => {
  vi.restoreAllMocks();
});

it.each(PREVIEW_WIDGET_IDS)(
  "renders the registered %s fixture through the docs preview server",
  async (widget) => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(
        new Error("Fixtures render without a network request"),
      );
    const preview = await renderPreview(
      {
        scope: "widget",
        plugin: pluginForWidget(widget),
        widget,
        format: "png",
        theme: "dark",
        user: "octocat",
        output_pair: false,
        options: {},
      },
      { readToken: () => "", readHttpLive: () => false },
    );
    expect(preview.provenance).toBe("fixture");
    expect(preview.files).toHaveLength(1);
    const file = preview.files[0];
    expect(file).toMatchObject({ id: widget, mime: "image/png" });
    for (const encoded of [file?.bytesBase64, file?.layoutBytesBase64]) {
      if (!encoded) throw new Error(`Missing PNG for ${widget}`);
      const png = Uint8Array.from(atob(encoded), (value) =>
        value.charCodeAt(0),
      );
      const header = new DataView(png.buffer, png.byteOffset, png.byteLength);
      expect(header.getUint32(0)).toBe(0x89504e47);
      expect(header.getUint32(16)).toBe(480);
      expect(header.getUint32(20)).toBe(160);
    }
    expect(fetch).not.toHaveBeenCalled();
  },
  20_000,
);
