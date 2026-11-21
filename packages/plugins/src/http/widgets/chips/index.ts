import type { ChipsOptions } from "@profile-bits/core";
import {
  type HttpClient,
  type NormalizedBadge,
  normalizeBadgeJson,
} from "@profile-bits/integrations";
import {
  assertTakumiTree,
  fromJsx,
  type Node,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { loadChipsPayloads, toChipsWidgetError } from "./load.js";
import { ChipsWidget } from "./widget.js";

export { ChipsWidgetError, loadChipsPayloads } from "./load.js";
export { ChipsWidget, NO_CHIPS_DATA } from "./widget.js";

type ChipsCardInput = {
  badges: readonly NormalizedBadge[];
  theme?: WidgetTheme;
};

type ChipsPayloadInput = {
  payloads: readonly unknown[];
  theme?: WidgetTheme;
};

async function buildChipsCard(input: ChipsCardInput): Promise<Node> {
  const node = await fromJsx(
    createElement(ChipsWidget, {
      badges: input.badges,
      ...(input.theme !== undefined ? { theme: input.theme } : {}),
    }),
  );
  assertTakumiTree(node);
  return node;
}

export async function renderChipsSvg(input: ChipsCardInput): Promise<string> {
  return renderSvg(await buildChipsCard(input));
}

/** Widget reader: map cached raw badge JSON to `{ label, message, color? }`. */
export function readChipsBadges(
  payloads: readonly unknown[],
): NormalizedBadge[] {
  try {
    return payloads.map((payload) => normalizeBadgeJson(payload));
  } catch (error: unknown) {
    throw toChipsWidgetError(error);
  }
}

function buildChipsCardFromPayloads(input: ChipsPayloadInput): Promise<Node> {
  return buildChipsCard({
    badges: readChipsBadges(input.payloads),
    ...(input.theme !== undefined ? { theme: input.theme } : {}),
  });
}

/** Consume cached badge JSON payloads. The widget performs no HTTP. */
export async function renderChipsFromPayloads(
  input: ChipsPayloadInput,
): Promise<string> {
  return renderSvg(await buildChipsCardFromPayloads(input));
}

export async function buildChipsCardFromClient(
  client: HttpClient,
  options: ChipsOptions,
  ctx: { user: string; theme?: WidgetTheme },
): Promise<Node> {
  const payloads = await loadChipsPayloads(client, options, ctx);
  return buildChipsCardFromPayloads({ ...ctx, payloads });
}

export async function renderChipsFromClient(
  client: HttpClient,
  options: ChipsOptions,
  ctx: { user: string; theme?: WidgetTheme },
): Promise<string> {
  return renderSvg(await buildChipsCardFromClient(client, options, ctx));
}
