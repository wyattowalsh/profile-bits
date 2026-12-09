/**
 * Stack Exchange user and answers payloads.
 * No HTTP. Omitted reputation and scores stay omitted. Explicit 0 is kept.
 */
import * as z from "zod";

export type StackUser = {
  userId?: number;
  displayName?: string;
  reputation?: number;
};

export type StackAnswer = {
  title: string;
  score?: number;
};

export type StackexchangeDump = {
  user: StackUser;
  answers: readonly StackAnswer[];
};

const UserItemSchema = z.object({
  user_id: z.number().int().positive().nullish(),
  display_name: z.string().nullish(),
  reputation: z.number().finite().nullish(),
});

const AnswerItemSchema = z.object({
  title: z.string().nullish(),
  score: z.number().finite().nullish(),
});

const EnvelopeSchema = z.object({
  items: z.array(z.unknown()),
  error_id: z.number().optional(),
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

function readUser(raw: unknown): StackUser | null {
  const parsed = UserItemSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const user: StackUser = {};
  if (
    parsed.data.user_id != null &&
    Number.isSafeInteger(parsed.data.user_id)
  ) {
    user.userId = parsed.data.user_id;
  }
  const displayName = cleanText(parsed.data.display_name);
  if (displayName !== undefined) {
    user.displayName = displayName;
  }
  if (parsed.data.reputation != null) {
    user.reputation = parsed.data.reputation;
  }
  if (
    user.userId === undefined &&
    user.displayName === undefined &&
    user.reputation === undefined
  ) {
    return null;
  }
  return user;
}

function readAnswer(raw: unknown): StackAnswer | null {
  const parsed = AnswerItemSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const title = cleanText(parsed.data.title);
  if (title === undefined) {
    return null;
  }
  const answer: StackAnswer = { title };
  if (parsed.data.score != null) {
    answer.score = parsed.data.score;
  }
  return answer;
}

/** User envelope. Null is an error, an empty items list, or no identity. */
export function parseStackUser(raw: unknown): StackUser | null {
  const envelope = EnvelopeSchema.safeParse(raw);
  if (!envelope.success || envelope.data.error_id != null) {
    return null;
  }
  for (const item of envelope.data.items) {
    const user = readUser(item);
    if (user != null) {
      return user;
    }
  }
  return null;
}

/** Answers envelope. Null is a failed payload. An empty list is no titled answers. */
export function parseStackAnswers(raw: unknown): StackAnswer[] | null {
  const envelope = EnvelopeSchema.safeParse(raw);
  if (!envelope.success || envelope.data.error_id != null) {
    return null;
  }
  const answers: StackAnswer[] = [];
  for (const item of envelope.data.items) {
    const answer = readAnswer(item);
    if (answer != null) {
      answers.push(answer);
    }
  }
  return answers;
}

const DumpUserSchema = z.object({
  userId: z.number().int().positive().nullish(),
  displayName: z.string().nullish(),
  reputation: z.number().finite().nullish(),
});

export function stackUser(payload: unknown): StackUser | null {
  const parsed = DumpUserSchema.safeParse(asRecord(payload)?.user);
  if (!parsed.success) {
    return null;
  }
  const user: StackUser = {};
  if (parsed.data.userId != null && Number.isSafeInteger(parsed.data.userId)) {
    user.userId = parsed.data.userId;
  }
  const displayName = cleanText(parsed.data.displayName);
  if (displayName !== undefined) {
    user.displayName = displayName;
  }
  if (parsed.data.reputation != null) {
    user.reputation = parsed.data.reputation;
  }
  if (
    user.userId === undefined &&
    user.displayName === undefined &&
    user.reputation === undefined
  ) {
    return null;
  }
  return user;
}

export function stackAnswers(payload: unknown): StackAnswer[] {
  const answers = asRecord(payload)?.answers;
  if (!Array.isArray(answers)) {
    return [];
  }
  const rows: StackAnswer[] = [];
  for (const item of answers) {
    const answer = readAnswer(item);
    if (answer != null) {
      rows.push(answer);
    }
  }
  return rows;
}
