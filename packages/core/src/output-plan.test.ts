import { describe, expect, it } from "vitest";
import {
  applyPolarityFilename,
  outputFileExtension,
  planWidgetOutputFiles,
  widgetOutputFile,
} from "./output-plan.js";
import {
  FIRST_PARTY_PLUGIN_IDS,
  FIRST_PARTY_WIDGET_IDS,
  OUTPUT_FORMATS,
  PluginsConfigSchema,
  type WidgetId,
} from "./types.js";

const SINGLE_SVG = {
  format: "svg",
  outputPair: false,
  polarity: "dark",
} as const;
const FIXTURE_URL = "https://example.com/profile.json";
const REQUIRED_OPTIONS: Partial<Record<WidgetId, unknown>> = {
  repo: { repo: "octocat/hello-world" },
  feed: { url: FIXTURE_URL },
  latest: { url: FIXTURE_URL },
  json: { url: FIXTURE_URL },
  chips: { preset: "shieldcn", types: ["npm"], package: "react" },
};

describe("widgetOutputFile", () => {
  it("uses schema-consistent default stems for every registered pack widget", () => {
    const checked: WidgetId[] = [];
    for (const pack of FIRST_PARTY_PLUGIN_IDS) {
      const widgets = PluginsConfigSchema.shape[pack].unwrap().shape.widgets;
      const shape =
        "unwrap" in widgets ? widgets.unwrap().shape : widgets.shape;
      for (const widget of FIRST_PARTY_WIDGET_IDS) {
        if (!(widget in shape)) {
          continue;
        }
        const schema = shape[widget as keyof typeof shape] as {
          parse(input: unknown): { filename?: string };
        };
        const { filename = widget } = schema.parse(
          REQUIRED_OPTIONS[widget] ?? {},
        );
        expect(widgetOutputFile({ ...SINGLE_SVG, widget }).filename).toBe(
          `${filename}.svg`,
        );
        checked.push(widget);
      }
    }
    expect(checked.sort()).toEqual([...FIRST_PARTY_WIDGET_IDS].sort());
  });

  it.each([...OUTPUT_FORMATS])(
    "uses the %s file extension and declared size",
    (format) => {
      const extension = format === "apng" ? "png" : format;
      expect(outputFileExtension(format)).toBe(extension);
      expect(
        widgetOutputFile({ ...SINGLE_SVG, widget: "demo", format }),
      ).toEqual({
        id: "demo",
        filename: `demo.${extension}`,
        extension,
        polarity: "dark",
        width: format === "ico" ? 240 : 480,
        height: format === "ico" ? 80 : 160,
      });
    },
  );

  it("keeps custom relative filenames, the fixed demo name, and a blank default", () => {
    expect(
      widgetOutputFile({
        ...SINGLE_SVG,
        widget: "repo",
        filename: "projects/archive.v2",
      }).filename,
    ).toBe("projects/archive.v2.svg");
    expect(
      widgetOutputFile({ ...SINGLE_SVG, widget: "demo", filename: "override" })
        .filename,
    ).toBe("demo.svg");
    expect(
      widgetOutputFile({ ...SINGLE_SVG, widget: "coding", filename: "   " })
        .filename,
    ).toBe("wakatime.svg");
  });
});

describe("planWidgetOutputFiles", () => {
  it("plans paired files in the same order as Action rendering with canonical APNG extensions", () => {
    const files = planWidgetOutputFiles({
      format: "apng",
      outputPair: true,
      polarity: "dark",
      widgets: [
        { widget: "coding" },
        { widget: "stats", filename: "cards/summary" },
      ],
    });
    expect(files.map((file) => [file.polarity, file.filename])).toEqual([
      ["light", "wakatime.png"],
      ["dark", "wakatime-dark.png"],
      ["light", "cards/summary.png"],
      ["dark", "cards/summary-dark.png"],
    ]);
  });

  it("returns no files for an empty selection", () => {
    expect(planWidgetOutputFiles({ ...SINGLE_SVG, widgets: [] })).toEqual([]);
  });

  it("fails when paired names alias another widget, even across case and separators", () => {
    expect(() =>
      planWidgetOutputFiles({
        ...SINGLE_SVG,
        outputPair: true,
        widgets: [
          { widget: "stats", filename: "cards/summary" },
          { widget: "repo", filename: "cards\\SUMMARY-DARK" },
        ],
      }),
    ).toThrow("multiple widgets produce the same output file");
  });

  it("fails when a planned file would need to also be a directory", () => {
    expect(() =>
      planWidgetOutputFiles({
        ...SINGLE_SVG,
        widgets: [
          { widget: "stats" },
          { widget: "repo", filename: "stats.svg/repo" },
        ],
      }),
    ).toThrow("a widget output file conflicts with a directory");
  });
});

describe("applyPolarityFilename", () => {
  it("preserves directories and existing names received from Action render adapters", () => {
    expect(applyPolarityFilename("cards.v2/.sample", "dark", true)).toBe(
      "cards.v2/.sample-dark",
    );
    expect(applyPolarityFilename("cards.v2/sample.svg", "dark", true)).toBe(
      "cards.v2/sample-dark.svg",
    );
    expect(applyPolarityFilename("cards.v2/sample.svg", "dark", false)).toBe(
      "cards.v2/sample.svg",
    );
  });
});
