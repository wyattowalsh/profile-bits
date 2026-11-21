/**
 * Launchpad person and PPA collection payloads.
 * Widgets select the person and PPAs. No HTTP.
 */
import * as z from "zod";

export type LaunchpadPerson = {
  name: string;
  displayName?: string;
  karma?: number;
};

export type LaunchpadPpa = {
  name: string;
  displayName?: string;
  description?: string;
};

export type LaunchpadDump = {
  person: LaunchpadPerson;
  ppas?: readonly LaunchpadPpa[];
};

const PersonSchema = z.object({
  name: z.string(),
  display_name: z.string().nullish(),
  displayName: z.string().nullish(),
  karma: z.number().finite().nullish(),
});

const PpaSchema = z.object({
  name: z.string().nullish(),
  displayname: z.string().nullish(),
  display_name: z.string().nullish(),
  displayName: z.string().nullish(),
  description: z.string().nullish(),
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

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function readPerson(raw: unknown): LaunchpadPerson | null {
  const parsed = PersonSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const name = parsed.data.name.trim();
  if (name.length < 1) {
    return null;
  }
  const person: LaunchpadPerson = { name };
  const displayName =
    clean(parsed.data.display_name) ?? clean(parsed.data.displayName);
  if (displayName !== undefined) {
    person.displayName = displayName;
  }
  if (parsed.data.karma != null) {
    person.karma = parsed.data.karma;
  }
  return person;
}

function readPpa(raw: unknown): LaunchpadPpa | null {
  const parsed = PpaSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const displayName =
    clean(parsed.data.displayname) ??
    clean(parsed.data.display_name) ??
    clean(parsed.data.displayName);
  const name = clean(parsed.data.name) ?? displayName;
  if (name === undefined) {
    return null;
  }
  const ppa: LaunchpadPpa = { name };
  if (displayName !== undefined) {
    ppa.displayName = displayName;
  }
  const description = clean(parsed.data.description);
  if (description !== undefined) {
    ppa.description = description;
  }
  return ppa;
}

/** Person resource. Null is an empty identity. */
export function parseLaunchpadPerson(raw: unknown): LaunchpadPerson | null {
  return readPerson(raw);
}

/**
 * PPA collection.
 * Null is a failed envelope. A missing `entries` list is an empty collection.
 */
export function parseLaunchpadPpas(raw: unknown): LaunchpadPpa[] | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const entries = record.entries;
  if (entries == null) {
    return [];
  }
  if (!Array.isArray(entries)) {
    return null;
  }
  const rows: LaunchpadPpa[] = [];
  for (const item of entries) {
    const ppa = readPpa(item);
    if (ppa != null) {
      rows.push(ppa);
    }
  }
  return rows;
}

/** Widget helper. Does not invent karma when the dump omits it. */
export function launchpadPerson(payload: unknown): LaunchpadPerson | null {
  return readPerson(asRecord(payload)?.person);
}

/**
 * Widget helper.
 * Undefined when the dump omits ppas. An empty list is present.
 */
export function launchpadPpas(
  payload: unknown,
): readonly LaunchpadPpa[] | undefined {
  const record = asRecord(payload);
  if (record == null || !("ppas" in record)) {
    return undefined;
  }
  if (!Array.isArray(record.ppas)) {
    return undefined;
  }
  const rows: LaunchpadPpa[] = [];
  for (const item of record.ppas) {
    const ppa = readPpa(item);
    if (ppa != null) {
      rows.push(ppa);
    }
  }
  return rows;
}
