/**
 * AniList GraphQL user and activity payloads. No HTTP.
 */
import * as z from "zod";

export type AnilistPart = {
  label: string;
  value: number;
};

export type AnilistActivity = {
  at: number;
  label: string;
};

export type AnilistUser = {
  id: number;
  name: string;
  parts?: readonly AnilistPart[];
};

export type AnilistDump = {
  name: string;
  parts?: readonly AnilistPart[];
  activity: readonly AnilistActivity[];
};

const StatusSchema = z.object({
  status: z.string(),
  count: z.number().finite(),
});

const MediaStatsSchema = z.object({
  count: z.number().finite().nullish(),
  statuses: z.array(StatusSchema).nullish(),
});

const UserSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  statistics: z
    .object({
      anime: MediaStatsSchema.nullish(),
      manga: MediaStatsSchema.nullish(),
    })
    .nullish(),
});

const ActivitySchema = z.object({
  createdAt: z.number().finite(),
  status: z.string().nullish(),
  progress: z.string().nullish(),
  media: z
    .object({
      title: z
        .object({
          romaji: z.string().nullish(),
        })
        .nullish(),
    })
    .nullish(),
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

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/[_\s]+/)
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function mediaParts(
  prefix: string,
  media: z.infer<typeof MediaStatsSchema> | null | undefined,
): AnilistPart[] {
  if (media == null) {
    return [];
  }
  const statuses = media.statuses ?? [];
  if (statuses.length > 0) {
    const parts: AnilistPart[] = [];
    for (const status of statuses) {
      const label = clean(status.status);
      const value = count(status.count);
      if (label === undefined || value === undefined) {
        continue;
      }
      parts.push({
        label: `${prefix} ${titleCase(label)} · ${String(value)}`,
        value,
      });
    }
    return parts;
  }
  const total = count(media.count);
  if (total === undefined) {
    return [];
  }
  return [{ label: `${prefix} · ${String(total)}`, value: total }];
}

/** GraphQL `data` from the user query. Null is an empty identity. */
export function parseAnilistUser(raw: unknown): AnilistUser | null {
  const parsed = UserSchema.safeParse(asRecord(raw)?.User);
  if (!parsed.success || !Number.isSafeInteger(parsed.data.id)) {
    return null;
  }
  const name = clean(parsed.data.name);
  if (name === undefined) {
    return null;
  }
  const parts = [
    ...mediaParts("Anime", parsed.data.statistics?.anime),
    ...mediaParts("Manga", parsed.data.statistics?.manga),
  ];
  const user: AnilistUser = { id: parsed.data.id, name };
  if (parts.length > 0) {
    user.parts = parts;
  }
  return user;
}

/** Activity connection. Null is a failed envelope. */
export function parseAnilistActivity(raw: unknown): AnilistActivity[] | null {
  const activities = asRecord(asRecord(raw)?.Page)?.activities;
  if (!Array.isArray(activities)) {
    return null;
  }
  const rows: AnilistActivity[] = [];
  for (const item of activities) {
    if (item == null) {
      continue;
    }
    const parsed = ActivitySchema.safeParse(item);
    if (!parsed.success || !Number.isSafeInteger(parsed.data.createdAt)) {
      continue;
    }
    const title = clean(parsed.data.media?.title?.romaji);
    const status = clean(parsed.data.status);
    const progress = clean(parsed.data.progress);
    const labelParts = [title, status, progress].filter(
      (part): part is string => part !== undefined,
    );
    if (labelParts.length < 1) {
      continue;
    }
    rows.push({ at: parsed.data.createdAt, label: labelParts.join(" · ") });
  }
  return rows;
}

export function anilistParts(payload: unknown): AnilistPart[] | undefined {
  const record = asRecord(payload);
  if (record == null || !("parts" in record)) {
    return undefined;
  }
  const parts = record.parts;
  if (!Array.isArray(parts)) {
    return undefined;
  }
  const rows: AnilistPart[] = [];
  for (const item of parts) {
    const parsed = z
      .object({ label: z.string(), value: z.number().finite() })
      .safeParse(item);
    if (!parsed.success) {
      continue;
    }
    const label = clean(parsed.data.label);
    const value = count(parsed.data.value);
    if (label === undefined || value === undefined) {
      continue;
    }
    rows.push({ label, value });
  }
  return rows;
}

export function anilistActivity(payload: unknown): AnilistActivity[] {
  const activity = asRecord(payload)?.activity;
  if (!Array.isArray(activity)) {
    return [];
  }
  const rows: AnilistActivity[] = [];
  for (const item of activity) {
    const record = asRecord(item);
    const label = clean(
      typeof record?.label === "string" ? record.label : undefined,
    );
    const at = record?.at;
    if (label === undefined || typeof at !== "number" || !Number.isFinite(at)) {
      continue;
    }
    rows.push({ at, label });
  }
  return rows;
}
