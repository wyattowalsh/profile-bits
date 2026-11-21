import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { packageViewModel } from "./view-model.js";
import { PackageWidget } from "./widget.js";

export async function buildPackageCard(input: {
  payload: unknown;
  theme?: WidgetTheme;
}) {
  const model = packageViewModel(input.payload);
  const node = await fromJsx(
    createElement(PackageWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return node;
}

export async function renderPackageSvg(
  input: Parameters<typeof buildPackageCard>[0],
): Promise<string> {
  return renderSvg(await buildPackageCard(input));
}
