import type { HttpClient } from "@profile-bits/integrations";
import { type Node, renderSvg } from "@profile-bits/renderer";
import type { ThemePalette } from "@profile-bits/themes";
import { isEmptyJsonResult, JsonJmesError, searchJson } from "./jmes.js";
import { jsonTemplate } from "./template.js";

export class JsonWidgetError extends Error {
  override readonly name = "JsonWidgetError";
  readonly outcome = "fail_widget" as const;

  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
  }
}

type JsonCardInput = {
  value: unknown;
  url?: string;
  empty?: boolean;
  theme?: ThemePalette;
};

type JsonPayloadInput = {
  payload: unknown;
  jmespath: string;
  url?: string;
  theme?: ThemePalette;
};

type JsonClientInput = {
  url: string;
  jmespath: string;
  timeout_ms?: number;
  headers?: Readonly<Record<string, string>>;
  theme?: ThemePalette;
};

function buildJsonCard(input: JsonCardInput): Node {
  const empty = input.empty ?? isEmptyJsonResult(input.value);
  return jsonTemplate({ ...input, empty });
}

export async function renderJsonSvg(input: JsonCardInput): Promise<string> {
  return renderSvg(buildJsonCard(input));
}

/** Widget-side JMESPath reader. MUST NOT filter the http client dump. */
export function readJsonDump(payload: unknown, jmespath: string): unknown {
  return searchJson(payload, jmespath);
}

function buildJsonCardFromPayload(input: JsonPayloadInput): Node {
  let value: unknown;
  try {
    value = readJsonDump(input.payload, input.jmespath);
  } catch (error: unknown) {
    const message =
      error instanceof JsonJmesError ? error.message : "invalid jmespath";
    throw new JsonWidgetError(message, { cause: error });
  }
  return buildJsonCard({
    value,
    ...(input.url !== undefined ? { url: input.url } : {}),
    ...(input.theme !== undefined ? { theme: input.theme } : {}),
  });
}

/** Consume a cached http JSON payload. The widget performs no HTTP. */
export async function renderJsonFromPayload(
  input: JsonPayloadInput,
): Promise<string> {
  return renderSvg(buildJsonCardFromPayload(input));
}

/** Cached full JSON dump. `jmespath` stays a widget reader, not a fetch filter. */
export async function loadJsonPayload(
  client: HttpClient,
  request: {
    url: string;
    timeout_ms?: number;
    headers?: Readonly<Record<string, string>>;
  },
): Promise<unknown> {
  return client.fetchJson({
    url: request.url,
    ...(request.timeout_ms !== undefined
      ? { timeout_ms: request.timeout_ms }
      : {}),
    ...(request.headers !== undefined ? { headers: request.headers } : {}),
  });
}

export async function buildJsonCardFromClient(
  client: HttpClient,
  input: JsonClientInput,
): Promise<Node> {
  const payload = await loadJsonPayload(client, input);
  return buildJsonCardFromPayload({ ...input, payload });
}

export async function renderJsonFromClient(
  client: HttpClient,
  input: JsonClientInput,
): Promise<string> {
  return renderSvg(await buildJsonCardFromClient(client, input));
}

export { formatJsonRows, isEmptyJsonResult, searchJson } from "./jmes.js";
export { jsonHostnameLabel, jsonTemplate, NO_JSON_DATA } from "./template.js";
