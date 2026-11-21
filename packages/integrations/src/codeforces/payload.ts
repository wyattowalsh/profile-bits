/**
 * Codeforces user.info and user.rating payloads.
 * Widgets select rating and contests from the normalized dump. No HTTP.
 */
import * as z from "zod";

export type CodeforcesUser = {
  handle: string;
  rating?: number;
  maxRating?: number;
  rank?: string;
  maxRank?: string;
};

export type CodeforcesContest = {
  contestId: number;
  contestName: string;
  ratingUpdateTimeSeconds: number;
  rank?: number;
  newRating?: number;
};

export type CodeforcesDump = {
  user: CodeforcesUser;
  contests: readonly CodeforcesContest[];
};

const OkEnvelopeSchema = z.object({
  status: z.literal("OK"),
  result: z.array(z.unknown()),
});

const UserItemSchema = z.object({
  handle: z.string(),
  rating: z.number().finite().nullish(),
  maxRating: z.number().finite().nullish(),
  rank: z.string().nullish(),
  maxRank: z.string().nullish(),
});

const ContestItemSchema = z.object({
  contestId: z.number().int().positive(),
  contestName: z.string(),
  ratingUpdateTimeSeconds: z.number().int().nonnegative(),
  rank: z.number().int().nonnegative().nullish(),
  newRating: z.number().finite().nullish(),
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

function readUser(raw: unknown): CodeforcesUser | null {
  const parsed = UserItemSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const handle = parsed.data.handle.trim();
  if (handle.length < 1) {
    return null;
  }
  const user: CodeforcesUser = { handle };
  if (parsed.data.rating != null) {
    user.rating = parsed.data.rating;
  }
  if (parsed.data.maxRating != null) {
    user.maxRating = parsed.data.maxRating;
  }
  const rank = cleanText(parsed.data.rank);
  if (rank !== undefined) {
    user.rank = rank;
  }
  const maxRank = cleanText(parsed.data.maxRank);
  if (maxRank !== undefined) {
    user.maxRank = maxRank;
  }
  return user;
}

function readContest(raw: unknown): CodeforcesContest | null {
  const parsed = ContestItemSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  if (!Number.isSafeInteger(parsed.data.contestId)) {
    return null;
  }
  if (!Number.isSafeInteger(parsed.data.ratingUpdateTimeSeconds)) {
    return null;
  }
  const contestName = parsed.data.contestName.trim();
  if (contestName.length < 1) {
    return null;
  }
  const contest: CodeforcesContest = {
    contestId: parsed.data.contestId,
    contestName,
    ratingUpdateTimeSeconds: parsed.data.ratingUpdateTimeSeconds,
  };
  if (parsed.data.rank != null && Number.isSafeInteger(parsed.data.rank)) {
    contest.rank = parsed.data.rank;
  }
  if (parsed.data.newRating != null) {
    contest.newRating = parsed.data.newRating;
  }
  return contest;
}

function collectContests(items: readonly unknown[]): CodeforcesContest[] {
  const rows: CodeforcesContest[] = [];
  const indexById = new Map<number, number>();
  for (const item of items) {
    const contest = readContest(item);
    if (contest == null) {
      continue;
    }
    const existing = indexById.get(contest.contestId);
    if (existing === undefined) {
      indexById.set(contest.contestId, rows.length);
      rows.push(contest);
    } else {
      rows[existing] = contest;
    }
  }
  return rows;
}

/** user.info envelope. Null is an empty or failed identity. */
export function parseCodeforcesUserInfo(raw: unknown): CodeforcesUser | null {
  const envelope = OkEnvelopeSchema.safeParse(raw);
  if (!envelope.success || envelope.data.result.length < 1) {
    return null;
  }
  for (const item of envelope.data.result) {
    const user = readUser(item);
    if (user != null) {
      return user;
    }
  }
  return null;
}

/**
 * user.rating envelope.
 * Null is a failed envelope. An empty result is a user with no contests.
 */
export function parseCodeforcesContests(
  raw: unknown,
): CodeforcesContest[] | null {
  const envelope = OkEnvelopeSchema.safeParse(raw);
  if (!envelope.success) {
    return null;
  }
  return collectContests(envelope.data.result);
}

/** Widget helper. Does not invent a rating when the dump omits it. */
export function codeforcesRating(payload: unknown): CodeforcesUser | null {
  return readUser(asRecord(payload)?.user);
}

/** Widget helper. Missing contests are an empty list, not a failure. */
export function codeforcesContests(payload: unknown): CodeforcesContest[] {
  const contests = asRecord(payload)?.contests;
  if (!Array.isArray(contests)) {
    return [];
  }
  return collectContests(contests);
}
