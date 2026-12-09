/**
 * Docker Hub repository payload. Widgets read the normalized dump. No HTTP.
 */
import * as z from "zod";

export type DockerRepo = {
  name: string;
  stars?: number;
};

export type DockerhubDump = {
  name: string;
  pullCount?: number;
  starCount?: number;
};

const RepoSchema = z.object({
  namespace: z.string(),
  name: z.string(),
  pull_count: z.number().finite().nullish(),
  star_count: z.number().finite().nullish(),
});

function clean(value: string | null | undefined): string | undefined {
  if (value == null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

function count(value: number | null | undefined): number | undefined {
  if (value == null || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

/** Repository body. Null is an empty identity. */
export function parseDockerhubRepo(raw: unknown): DockerhubDump | null {
  const parsed = RepoSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const namespace = clean(parsed.data.namespace);
  const name = clean(parsed.data.name);
  if (namespace === undefined || name === undefined) {
    return null;
  }
  const dump: DockerhubDump = { name: `${namespace}/${name}` };
  const pulls = count(parsed.data.pull_count);
  if (pulls !== undefined) {
    dump.pullCount = pulls;
  }
  const stars = count(parsed.data.star_count);
  if (stars !== undefined) {
    dump.starCount = stars;
  }
  return dump;
}

/** Undefined when pull_count was omitted. Zero stays zero. */
export function dockerPulls(payload: unknown): number | undefined {
  const value = asRecord(payload)?.pullCount;
  if (typeof value !== "number") {
    return undefined;
  }
  return count(value);
}

export function dockerRepo(payload: unknown): DockerRepo | null {
  const record = asRecord(payload);
  const name = clean(
    typeof record?.name === "string" ? record.name : undefined,
  );
  if (name === undefined) {
    return null;
  }
  const repo: DockerRepo = { name };
  if (typeof record?.starCount === "number") {
    const stars = count(record.starCount);
    if (stars !== undefined) {
      repo.stars = stars;
    }
  }
  return repo;
}
