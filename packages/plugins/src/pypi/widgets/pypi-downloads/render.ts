import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { downloadsViewModel } from "./view-model.js";
import { DownloadsWidget } from "./widget.js";

export async function buildDownloadsCard(input: {
  payload: unknown;
  theme?: WidgetTheme;
}) {
  const model = downloadsViewModel(input.payload);
  const node = await fromJsx(
    createElement(DownloadsWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return node;
}

export async function renderDownloadsSvg(
  input: Parameters<typeof buildDownloadsCard>[0],
): Promise<string> {
  return renderSvg(await buildDownloadsCard(input));
}
