/**
 * AtCoder contest history. Latest NewRating is the rating.
 * Missing NewRating values are omitted, not replaced with 0.
 */
import * as z from "zod";

export type AtcoderEntry = {
  contestName?: string;
  newRating?: number;
};

export type AtcoderDump = {
  user: string;
  history: readonly AtcoderEntry[];
};

const EntrySchema = z.object({
  ContestName: z.string().nullish(),
  NewRating: z.number().finite().nullish(),
});

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

const DumpEntrySchema = z.object({
  contestName: z.string().nullish(),
  newRating: z.number().finite().nullish(),
});

function readDumpEntry(raw: unknown): AtcoderEntry | null {
  const parsed = DumpEntrySchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const entry: AtcoderEntry = {};
  const contestName = parsed.data.contestName?.trim() ?? "";
  if (contestName.length > 0) {
    entry.contestName = contestName;
  }
  if (parsed.data.newRating != null) {
    entry.newRating = parsed.data.newRating;
  }
  if (entry.contestName === undefined && entry.newRating === undefined) {
    return null;
  }
  return entry;
}

function readEntry(raw: unknown): AtcoderEntry | null {
  if (raw == null || typeof raw !== "object") {
    return null;
  }
  const parsed = EntrySchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const entry: AtcoderEntry = {};
  const contestName = parsed.data.ContestName?.trim() ?? "";
  if (contestName.length > 0) {
    entry.contestName = contestName;
  }
  if (parsed.data.NewRating != null) {
    entry.newRating = parsed.data.NewRating;
  }
  if (entry.contestName === undefined && entry.newRating === undefined) {
    return null;
  }
  return entry;
}

/** History array. Null when the payload is not an array. */
export function parseAtcoderHistory(raw: unknown): AtcoderEntry[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const history: AtcoderEntry[] = [];
  for (const item of raw) {
    const entry = readEntry(item);
    if (entry != null) {
      history.push(entry);
    }
  }
  return history;
}

function dumpHistory(payload: unknown): AtcoderEntry[] | null {
  const history = asRecord(payload)?.history;
  if (!Array.isArray(history)) {
    return null;
  }
  const entries: AtcoderEntry[] = [];
  for (const item of history) {
    const entry = readDumpEntry(item);
    if (entry != null) {
      entries.push(entry);
    }
  }
  return entries;
}

/** Latest present NewRating. Undefined when every entry omits it. */
export function atcoderRating(payload: unknown): number | undefined {
  const entries = dumpHistory(payload);
  if (entries == null) {
    return undefined;
  }
  let latest: number | undefined;
  for (const entry of entries) {
    if (entry.newRating !== undefined) {
      latest = entry.newRating;
    }
  }
  return latest;
}

/** Present NewRating values in contest order. Missing entries are skipped. */
export function atcoderHistory(payload: unknown): number[] {
  const entries = dumpHistory(payload);
  if (entries == null) {
    return [];
  }
  const values: number[] = [];
  for (const entry of entries) {
    if (entry.newRating !== undefined) {
      values.push(entry.newRating);
    }
  }
  return values;
}
