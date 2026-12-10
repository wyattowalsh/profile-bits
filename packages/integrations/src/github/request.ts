import type { SkipFailOutcome } from "@profile-bits/core";
import { readBoundedBytes, retryDelayMs } from "../transport.js";
import type { GithubRequestCache } from "./cache.js";
import type { GithubRestFetch } from "./rest.js";

const REQUEST_BUDGET_MS = 30_000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const MAX_ATTEMPTS = 3;
const DEFAULT_RATE_LIMIT_DELAY_MS = 60_000;

export type GithubRequestOptions = {
  signal?: AbortSignal;
  timeoutMs?: number;
  now?: () => number;
  wait?: (delay: number, signal: AbortSignal) => Promise<void>;
};

export function githubRequestBudget(options: GithubRequestOptions = {}) {
  const timeoutMs = options.timeoutMs ?? REQUEST_BUDGET_MS;
  const now = options.now ?? Date.now;
  const timeout = AbortSignal.timeout(timeoutMs);
  return {
    signal:
      options.signal === undefined
        ? timeout
        : AbortSignal.any([options.signal, timeout]),
    deadline: now() + timeoutMs,
    now,
    wait: options.wait ?? waitForRetry,
  };
}

export type GithubRequestBudget = ReturnType<typeof githubRequestBudget>;

export type GithubTransportBudget = Omit<GithubRequestBudget, "deadline"> & {
  hasTimeForRetry(delay: number): boolean;
};

export function githubHeaders(headers: Headers): Record<string, string> {
  return Object.fromEntries(headers);
}

export function fetchGithubJson(input: {
  cache: GithubRequestCache;
  url: URL;
  init: RequestInit;
  fetchImpl: GithubRestFetch;
  budget: GithubTransportBudget;
  classify: (response: Response, body: unknown) => SkipFailOutcome;
}): Promise<{ status: number; body: unknown; outcome: SkipFailOutcome }> {
  return input.cache.serialize(async () => {
    const { budget } = input;
    for (let attempt = 1; ; attempt += 1) {
      budget.signal.throwIfAborted();
      const response = await input.fetchImpl(input.url, {
        ...input.init,
        signal: budget.signal,
      });
      const bytes = await readBoundedBytes(
        response,
        MAX_BODY_BYTES,
        budget.signal,
      );
      const body = decodeJson(bytes);
      const outcome = input.classify(response, body);
      const result = { status: response.status, body, outcome };
      if (outcome !== "fail_after_backoff" || attempt === MAX_ATTEMPTS) {
        return result;
      }
      const now = budget.now();
      const delay = retryDelayMs(
        response.headers,
        now,
        graphqlResetDelay(body, now) ??
          DEFAULT_RATE_LIMIT_DELAY_MS * 2 ** (attempt - 1),
      );
      if (!budget.hasTimeForRetry(delay)) {
        return result;
      }
      await budget.wait(delay, budget.signal);
      if (!budget.hasTimeForRetry(0)) {
        return result;
      }
    }
  });
}

function decodeJson(bytes: Uint8Array): unknown {
  const text = new TextDecoder().decode(bytes);
  if (text.trim() === "") {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { raw: text };
  }
}

function graphqlResetDelay(body: unknown, now: number): number | undefined {
  const envelope = asRecord(body);
  const rate = asRecord(
    envelope?.rateLimit ?? asRecord(envelope?.data)?.rateLimit,
  );
  if (rate?.remaining !== 0 || typeof rate.resetAt !== "string") {
    return undefined;
  }
  const resetAt = Date.parse(rate.resetAt);
  return Number.isFinite(resetAt) ? Math.max(0, resetAt - now) : undefined;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

async function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, delay);
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", abort, { once: true });
  });
}
