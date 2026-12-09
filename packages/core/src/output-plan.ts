import type { ThemeMember } from "./themes-for.js";
import { CARD_SIZE, type OutputFormat, type WidgetId } from "./types.js";
import { CODING_FILENAME_DEFAULT } from "./wakatime-schema.js";

type Polarity = ThemeMember["polarity"];

export type OutputFileExtension = Exclude<OutputFormat, "apng">;

export type WidgetOutputFile = {
  id: WidgetId;
  filename: string;
  extension: OutputFileExtension;
  polarity: Polarity;
  width: number;
  height: number;
};

type WidgetOutputName = { widget: WidgetId; filename?: string | undefined };
type WidgetOutputOptions = {
  format: OutputFormat;
  outputPair: boolean;
  polarity: Polarity;
};

export function outputFileExtension(format: OutputFormat): OutputFileExtension {
  return format === "apng" ? "png" : format;
}

export function applyPolarityFilename(
  path: string,
  polarity: Polarity,
  outputPair: boolean,
): string {
  if (!outputPair || polarity === "light") {
    return path;
  }
  const slash = path.lastIndexOf("/");
  const dot = path.lastIndexOf(".");
  if (dot <= slash + 1) {
    return `${path}-dark`;
  }
  return `${path.slice(0, dot)}-dark${path.slice(dot)}`;
}

/** File identity and nominal artwork dimensions without rendering or I/O. */
export function widgetOutputFile(
  options: WidgetOutputName & WidgetOutputOptions,
): WidgetOutputFile {
  const { widget: id, filename, format, outputPair, polarity } = options;
  const defaultStem = id === "coding" ? CODING_FILENAME_DEFAULT : id;
  const stem = id !== "demo" && filename?.trim() ? filename : defaultStem;
  const extension = outputFileExtension(format);
  const scale = format === "ico" ? 0.5 : 1;
  return {
    id,
    filename: applyPolarityFilename(
      `${stem}.${extension}`,
      polarity,
      outputPair,
    ),
    extension,
    polarity,
    width: CARD_SIZE.width * scale,
    height: CARD_SIZE.height * scale,
  };
}

/** Output paths are compared case-insensitively for portable delivery. */
export function findWidgetOutputPathConflict(
  paths: readonly string[],
): "duplicate" | "file-directory" | undefined {
  const files = new Set(paths.map((path) => path.toLowerCase()));
  if (files.size !== paths.length) {
    return "duplicate";
  }
  for (const path of files) {
    for (
      let slash = path.indexOf("/");
      slash !== -1;
      slash = path.indexOf("/", slash + 1)
    ) {
      if (files.has(path.slice(0, slash))) {
        return "file-directory";
      }
    }
  }
  return undefined;
}

/** Select the expected files in widget order, with light before dark. */
export function planWidgetOutputFiles(
  options: WidgetOutputOptions & { widgets: readonly WidgetOutputName[] },
): WidgetOutputFile[] {
  const { widgets, format, outputPair, polarity } = options;
  const polarities: readonly Polarity[] = outputPair
    ? ["light", "dark"]
    : [polarity];
  const files = widgets.flatMap((widget) =>
    polarities.map((member) =>
      widgetOutputFile({ ...widget, format, outputPair, polarity: member }),
    ),
  );
  const paths = files.map((file) =>
    file.filename
      .replaceAll("\\", "/")
      .split("/")
      .filter((part) => part !== "" && part !== ".")
      .join("/"),
  );
  const conflict = findWidgetOutputPathConflict(paths);
  if (conflict === "duplicate") {
    throw new Error("multiple widgets produce the same output file");
  }
  if (conflict === "file-directory") {
    throw new Error("a widget output file conflicts with a directory");
  }
  return files;
}
