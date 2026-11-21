/**
 * CTFtime user payload. Nickname and rating are kept only when present.
 * Events come from an events array on the same user document.
 */
import * as z from "zod";

export type CtftimeUser = {
  id?: number;
  nickname?: string;
  rating?: number;
};

export type CtftimeEvent = {
  label: string;
  time?: string;
  points?: number;
};

export type CtftimeDump = {
  user: CtftimeUser;
  events: readonly CtftimeEvent[];
};

const EventSchema = z.object({
  name: z.string().nullish(),
  title: z.string().nullish(),
  label: z.string().nullish(),
  start: z.string().nullish(),
  time: z.string().nullish(),
  points: z.number().finite().nullish(),
});

const UserSchema = z.object({
  id: z.number().int().positive().nullish(),
  nickname: z.string().nullish(),
  rating: z.number().finite().nullish(),
  events: z.array(z.unknown()).nullish(),
});

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function cleanText(value: string | null | undefined): string | undefined {
  if (value == null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

function readEvent(raw: unknown): CtftimeEvent | null {
  const parsed = EventSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const label =
    cleanText(parsed.data.label) ??
    cleanText(parsed.data.name) ??
    cleanText(parsed.data.title);
  if (label === undefined) {
    return null;
  }
  const event: CtftimeEvent = { label };
  const time = cleanText(parsed.data.time) ?? cleanText(parsed.data.start);
  if (time !== undefined) {
    event.time = time;
  }
  if (parsed.data.points != null) {
    event.points = parsed.data.points;
  }
  return event;
}

/** User document. Null when it has no id, nickname, or rating. */
export function parseCtftimeUser(raw: unknown): CtftimeDump | null {
  const parsed = UserSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const user: CtftimeUser = {};
  if (parsed.data.id != null && Number.isSafeInteger(parsed.data.id)) {
    user.id = parsed.data.id;
  }
  const nickname = cleanText(parsed.data.nickname);
  if (nickname !== undefined) {
    user.nickname = nickname;
  }
  if (parsed.data.rating != null) {
    user.rating = parsed.data.rating;
  }
  if (
    user.id === undefined &&
    user.nickname === undefined &&
    user.rating === undefined
  ) {
    return null;
  }
  const events: CtftimeEvent[] = [];
  for (const item of parsed.data.events ?? []) {
    const event = readEvent(item);
    if (event != null) {
      events.push(event);
    }
  }
  return { user, events };
}

export function ctftimeUser(payload: unknown): CtftimeUser | null {
  const user = asRecord(asRecord(payload)?.user);
  if (user == null) {
    return null;
  }
  const parsed = parseCtftimeUser({ ...user, events: [] });
  return parsed?.user ?? null;
}

export function ctftimeEvents(payload: unknown): CtftimeEvent[] {
  const events = asRecord(payload)?.events;
  if (!Array.isArray(events)) {
    return [];
  }
  const rows: CtftimeEvent[] = [];
  for (const item of events) {
    const event = readEvent(item);
    if (event != null) {
      rows.push(event);
    }
  }
  return rows;
}
