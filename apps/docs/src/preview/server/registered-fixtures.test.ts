import { widgetOutputFile } from "@profile-bits/core";
import { expect, it, vi } from "vitest";
import { PREVIEW_PLUGIN_IDS, widgetsForPlugin } from "../types";
import { renderPreview } from "./render-preview";

it("renders every registered widget offline under its Action filename", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("Fixture requested the network"));
  try {
    for (const plugin of PREVIEW_PLUGIN_IDS) {
      const widgets = widgetsForPlugin(plugin);
      const result = await renderPreview(
        {
          scope: "plugin",
          plugin,
          enabled: widgets,
          options: {},
          format: "svg",
          theme: "dark",
          output_pair: false,
          user: "octocat",
        },
        {
          fixturesOnly: true,
          includeLayout: false,
          now: () => new Date("2026-01-11T00:00:00Z"),
        },
      );
      expect(result.provenance).toBe("fixture");
      expect(result.files.map(({ filename }) => filename)).toEqual(
        widgets.map(
          (widget) =>
            widgetOutputFile({
              widget,
              format: "svg",
              outputPair: false,
              polarity: "dark",
            }).filename,
        ),
      );
      for (const file of result.files) {
        expect(
          Buffer.from(file.bytesBase64, "base64").toString("utf8"),
        ).toMatch(/<svg\b/);
      }
    }
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
}, 30_000);
