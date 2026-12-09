/**
 * Strava token, athlete, and activities payloads.
 * No HTTP. Omitted distances stay omitted. Explicit 0 is kept.
 */
import * as z from "zod";

export type StravaAthlete = {
  id: number;
  username?: string;
};

export type StravaActivity = {
  id: number;
  name: string;
  distance?: number;
};

export type StravaDump = {
  athlete: StravaAthlete;
  activities: readonly StravaActivity[];
  totalDistance?: number;
};

const TokenSchema = z.object({
  access_token: z.string(),
});

const AthleteSchema = z.object({
  id: z.number().int().positive(),
  username: z.string().nullish(),
});

const ActivitySchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  distance: z.number().finite().nullish(),
});

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function parseStravaAccessToken(raw: unknown): string | null {
  const parsed = TokenSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const token = parsed.data.access_token.trim();
  if (token.length < 1) {
    return null;
  }
  return token;
}

export function parseStravaAthlete(raw: unknown): StravaAthlete | null {
  const parsed = AthleteSchema.safeParse(raw);
  if (!parsed.success || !Number.isSafeInteger(parsed.data.id)) {
    return null;
  }
  const athlete: StravaAthlete = { id: parsed.data.id };
  const username = parsed.data.username?.trim() ?? "";
  if (username.length > 0) {
    athlete.username = username;
  }
  return athlete;
}

export function parseStravaActivities(raw: unknown): StravaActivity[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const activities: StravaActivity[] = [];
  for (const item of raw) {
    const parsed = ActivitySchema.safeParse(item);
    if (!parsed.success || !Number.isSafeInteger(parsed.data.id)) {
      continue;
    }
    const name = parsed.data.name.trim();
    if (name.length < 1) {
      continue;
    }
    const activity: StravaActivity = { id: parsed.data.id, name };
    if (parsed.data.distance != null) {
      activity.distance = parsed.data.distance;
    }
    activities.push(activity);
  }
  return activities;
}

/** Sum of present distances. Undefined when every distance is omitted. */
export function stravaTotalDistance(
  activities: readonly StravaActivity[],
): number | undefined {
  let total = 0;
  let seen = false;
  for (const activity of activities) {
    if (activity.distance !== undefined) {
      total += activity.distance;
      seen = true;
    }
  }
  return seen ? total : undefined;
}

export function stravaDistances(payload: unknown): number[] | undefined {
  const activities = asRecord(payload)?.activities;
  if (!Array.isArray(activities)) {
    return undefined;
  }
  const parsed = parseStravaActivities(activities);
  if (parsed == null) {
    return undefined;
  }
  const distances: number[] = [];
  for (const activity of parsed) {
    if (activity.distance !== undefined) {
      distances.push(activity.distance);
    }
  }
  return distances;
}

export function stravaTotal(payload: unknown): number | undefined {
  const record = asRecord(payload);
  if (record == null) {
    return undefined;
  }
  if (
    typeof record.totalDistance === "number" &&
    Number.isFinite(record.totalDistance)
  ) {
    return record.totalDistance;
  }
  const distances = stravaDistances(payload);
  if (distances === undefined || distances.length < 1) {
    return undefined;
  }
  return distances.reduce((sum, value) => sum + value, 0);
}
