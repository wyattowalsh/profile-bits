"use client";

import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { parse, pickOptions, serialize } from "./permalink";
import {
  isPreviewTheme,
  isTokenQueryKey,
  type PreviewFile,
  type PreviewOptions,
  type PreviewOutputFormat,
  type PreviewProvenance,
  type PreviewRequest,
  type PreviewResponse,
} from "./types";

export const PREVIEW_DEBOUNCE_MS = 200;
export const PREVIEW_ENDPOINT = "/api/preview";
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
export const STILL_FALLBACK_FORMAT: PreviewOutputFormat = "png";
export const MOTION_PREVIEW_FORMATS = ["gif", "apng"] as const;

export const PREVIEW_FETCH_HEADERS = {
  Accept: "application/json",
  "Content-Type": "application/json",
} as const;

export type PreviewFetch = (
  input: string,
  init: RequestInit,
) => Promise<Pick<Response, "ok" | "status" | "json">>;

export type PreviewControllerHost = {
  fetch: PreviewFetch;
  reducedMotion: () => boolean;
};

export type PreviewControllerListener = {
  onLoading?: (loading: boolean) => void;
  onResult?: (result: PreviewResponse, request: PreviewRequest) => void;
  onError?: (error: Error, body: PreviewRequest) => void;
};

export type PreviewController = {
  observe: (request: PreviewRequest) => void;
  generate: (request: PreviewRequest) => Promise<void>;
  dispose: () => void;
};

export type UsePreviewResult = {
  request: PreviewRequest;
  setRequest: Dispatch<SetStateAction<PreviewRequest>>;
  files: PreviewFile[];
  provenance: PreviewProvenance | undefined;
  generatedAt: string | undefined;
  loading: boolean;
  error: Error | undefined;
  generate: () => void;
  reducedMotion: boolean;
};

/** Bit isolator and demo widget auto-POST; stats/languages wait for Generate. */
export function isAutoPreviewScope(request: PreviewRequest): boolean {
  if (request.scope === "bit") {
    return true;
  }
  return request.widget === "demo";
}

export function prefersReducedMotion(
  media:
    | Pick<MediaQueryList, "matches">
    | null
    | undefined = lookupReducedMotion(),
): boolean {
  return media?.matches === true;
}

function lookupReducedMotion(): Pick<MediaQueryList, "matches"> | undefined {
  const host =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window
      : globalThis;
  if (typeof host.matchMedia !== "function") {
    return undefined;
  }
  return host.matchMedia(REDUCED_MOTION_QUERY);
}

function subscribeReducedMotion(onChange: () => void): () => void {
  const matchMedia =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia.bind(window)
      : globalThis.matchMedia?.bind(globalThis);
  if (typeof matchMedia !== "function") {
    return () => {};
  }
  const mq = matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener("change", onChange);
  return () => {
    mq.removeEventListener("change", onChange);
  };
}

function getReducedMotionSnapshot(): boolean {
  return prefersReducedMotion();
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

export function isMotionPreviewFormat(format: PreviewOutputFormat): boolean {
  return (MOTION_PREVIEW_FORMATS as readonly string[]).includes(format);
}

/** Force still bytes when prefers-reduced-motion. Never POST gif/apng. */
export function resolveClientPreviewFormat(
  format: PreviewOutputFormat,
  reducedMotion: boolean,
): PreviewOutputFormat {
  if (reducedMotion && isMotionPreviewFormat(format)) {
    return STILL_FALLBACK_FORMAT;
  }
  return format;
}

function withStillOptions(
  options: PreviewOptions,
  format: PreviewOutputFormat,
): PreviewOptions {
  const next: PreviewOptions = { ...options, format, animated: false };
  if (options.demo !== undefined) {
    next.demo = { ...options.demo, animate: false };
  }
  if (options.stats !== undefined) {
    next.stats = { ...options.stats, animate: false };
  }
  if (options.languages !== undefined) {
    next.languages = { ...options.languages, animate: false };
  }
  if (options.repo !== undefined) {
    next.repo = { ...options.repo, animate: false };
  }
  if (options.coding !== undefined) {
    next.coding = { ...options.coding, animate: false };
  }
  if (options.feed !== undefined) {
    next.feed = { ...options.feed, animate: false };
  }
  if (options.json !== undefined) {
    next.json = { ...options.json, animate: false };
  }
  if (options.chips !== undefined) {
    next.chips = { ...options.chips, animate: false };
  }
  return next;
}

function stripTokenFields(request: PreviewRequest): PreviewRequest {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(request)) {
    if (isTokenQueryKey(key) || key === "zip") {
      continue;
    }
    out[key] = value;
  }
  if ("options" in out) {
    out.options = pickOptions(out.options);
  }
  return out as PreviewRequest;
}

/**
 * Rebuild a PreviewRequest from permalink fields only.
 * Extra enumerable keys (tokens, zip) never enter the POST body.
 * Undefined until `theme` is a named catalog id or complete custom.
 */
export function toPreviewBody(
  request: PreviewRequest,
  reducedMotion = false,
): PreviewRequest | undefined {
  if (!isPreviewTheme(request.theme)) {
    return undefined;
  }
  const body = stripTokenFields(parse(serialize(request)));
  if (!isPreviewTheme(body.theme)) {
    return undefined;
  }
  if (!reducedMotion) {
    return body;
  }
  const format = resolveClientPreviewFormat(body.format, true);
  const options = withStillOptions(body.options, format);
  if (format === "webp" && options.demo === undefined) {
    options.demo = { animate: false };
  }
  return stripTokenFields({
    ...body,
    format,
    options,
  });
}

/** Permalink query for the picker state. Never includes tokens. Not still-coerced. */
export function previewPermalink(request: PreviewRequest): URLSearchParams {
  return serialize(request);
}

export async function postPreview(
  request: PreviewRequest,
  init: {
    fetch?: PreviewFetch;
    reducedMotion?: boolean;
    signal?: AbortSignal;
  } = {},
): Promise<PreviewResponse | undefined> {
  const fetchFn = init.fetch ?? globalThis.fetch.bind(globalThis);
  const reducedMotion = init.reducedMotion ?? prefersReducedMotion();
  const body = toPreviewBody(request, reducedMotion);
  if (body === undefined) {
    return undefined;
  }
  const response = await fetchFn(PREVIEW_ENDPOINT, {
    method: "POST",
    headers: { ...PREVIEW_FETCH_HEADERS },
    credentials: "same-origin",
    body: JSON.stringify(body),
    signal: init.signal,
  });
  if (!response.ok) {
    if (response.status === 503) {
      throw new Error("Preview is busy. Try again shortly.");
    }
    if (response.status === 408 || response.status === 504) {
      throw new Error("Preview timed out. Try again or select fewer widgets.");
    }
    throw new Error(`Preview request failed (${response.status})`);
  }
  return (await response.json()) as PreviewResponse;
}

/**
 * Debounce + POST controller. `observe` auto-fetches demo/bit after 200ms
 * when the theme is preview-ready; stats/languages require `generate`.
 * Incomplete custom themes skip the network. Never reads sessionStorage.
 */
export function createPreviewController(
  host: PreviewControllerHost,
  listener: PreviewControllerListener = {},
): PreviewController {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: AbortController | undefined;
  let generation = 0;

  function cancelTimer(): void {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  }

  function cancelInFlight(): void {
    abort?.abort();
    abort = undefined;
  }

  function dispose(): void {
    cancelTimer();
    cancelInFlight();
  }

  async function generate(request: PreviewRequest): Promise<void> {
    cancelTimer();
    cancelInFlight();
    const reducedMotion = host.reducedMotion();
    const body = toPreviewBody(request, reducedMotion);
    if (body === undefined) {
      listener.onLoading?.(false);
      return;
    }
    generation += 1;
    const id = generation;
    const controller = new AbortController();
    abort = controller;
    listener.onLoading?.(true);
    try {
      const result = await postPreview(request, {
        fetch: host.fetch,
        reducedMotion,
        signal: controller.signal,
      });
      if (
        id === generation &&
        !controller.signal.aborted &&
        result !== undefined
      ) {
        listener.onResult?.(result, body);
      }
    } catch (cause) {
      if (
        id !== generation ||
        controller.signal.aborted ||
        isAbortError(cause)
      ) {
        return;
      }
      listener.onError?.(
        cause instanceof Error ? cause : new Error(String(cause)),
        body,
      );
    } finally {
      if (abort === controller) {
        abort = undefined;
        listener.onLoading?.(false);
      }
    }
  }

  function observe(request: PreviewRequest): void {
    cancelTimer();
    if (abort !== undefined) {
      cancelInFlight();
      listener.onLoading?.(false);
    }
    if (!isAutoPreviewScope(request)) {
      return;
    }
    if (!isPreviewTheme(request.theme)) {
      listener.onLoading?.(false);
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      void generate(request);
    }, PREVIEW_DEBOUNCE_MS);
  }

  return { observe, generate, dispose };
}

function isAbortError(cause: unknown): boolean {
  return (
    typeof cause === "object" &&
    cause != null &&
    "name" in cause &&
    (cause as { name: string }).name === "AbortError"
  );
}

/**
 * Client preview hook. POSTs `/api/preview` with a PreviewRequest body.
 * Visitor tokens stay in sessionStorage — this hook never reads or sends them.
 */
export function usePreview(
  initial: PreviewRequest,
  active = true,
): UsePreviewResult {
  const [request, setRequest] = useState(initial);
  const [files, setFiles] = useState<PreviewFile[]>([]);
  const [provenance, setProvenance] = useState<PreviewProvenance | undefined>();
  const [generatedAt, setGeneratedAt] = useState<string | undefined>();
  const [resultRequest, setResultRequest] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<{ error: Error; request: string }>();
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );

  const requestRef = useRef(request);
  requestRef.current = request;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const sessionRef = useRef<PreviewController | undefined>(undefined);

  useEffect(() => {
    const session = createPreviewController(
      {
        fetch: globalThis.fetch.bind(globalThis),
        reducedMotion: () => reducedMotionRef.current,
      },
      {
        onLoading: (loading) => {
          if (loading) setFailure(undefined);
          setLoading(loading);
        },
        onResult: (result, body) => {
          setResultRequest(JSON.stringify(body));
          setFiles(result.files);
          setProvenance(result.provenance);
          setGeneratedAt(result.generatedAt);
        },
        onError: (error, body) =>
          setFailure({ error, request: JSON.stringify(body) }),
      },
    );
    sessionRef.current = session;
    return () => {
      session.dispose();
      sessionRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    sessionRef.current?.observe(
      toPreviewBody(request, reducedMotion) ?? request,
    );
  }, [active, request, reducedMotion]);

  const generate = useCallback(() => {
    void sessionRef.current?.generate(requestRef.current);
  }, []);

  const requestKey = JSON.stringify(toPreviewBody(request, reducedMotion));
  const matchesRequest =
    resultRequest !== undefined && resultRequest === requestKey;
  return {
    request,
    setRequest,
    files: matchesRequest ? files : [],
    provenance: matchesRequest ? provenance : undefined,
    generatedAt: matchesRequest ? generatedAt : undefined,
    loading,
    error: failure?.request === requestKey ? failure?.error : undefined,
    generate,
    reducedMotion,
  };
}
