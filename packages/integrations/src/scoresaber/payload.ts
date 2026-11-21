/**
 * ScoreSaber player and scores payloads.
 * Widgets select rank and score rows from the normalized dump. No HTTP.
 */

export type ScoresaberPlayer = {
  id: string;
  name?: string;
  pp?: number;
  rank?: number;
  countryRank?: number;
  country?: string;
};

export type ScoresaberScore = {
  song: string;
  author?: string;
  pp?: number;
  rank?: number;
};

export type ScoresaberDump = {
  player: ScoresaberPlayer;
  scores: readonly ScoresaberScore[];
};

const SCORE_CAP = 8;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function cleanText(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

function finiteNumber(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }
  return value;
}

function nonNegativeInt(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    return undefined;
  }
  return value;
}

function readId(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) {
    return String(value);
  }
  const text = cleanText(value);
  if (text !== undefined && /^\d{1,20}$/.test(text)) {
    return text;
  }
  return undefined;
}

function readApiPlayer(raw: unknown): ScoresaberPlayer | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = readId(record.id);
  if (id === undefined) {
    return null;
  }
  const player: ScoresaberPlayer = { id };
  const name = cleanText(record.name);
  if (name !== undefined) {
    player.name = name;
  }
  const pp = finiteNumber(record.pp);
  if (pp !== undefined) {
    player.pp = pp;
  }
  const rank = nonNegativeInt(record.rank);
  if (rank !== undefined) {
    player.rank = rank;
  }
  const countryRank = nonNegativeInt(record.countryRank);
  if (countryRank !== undefined) {
    player.countryRank = countryRank;
  }
  const country = cleanText(record.country);
  if (country !== undefined) {
    player.country = country;
  }
  return player;
}

function readApiScore(raw: unknown): ScoresaberScore | null {
  const row = asRecord(raw);
  const board = asRecord(row?.leaderboard);
  const score = asRecord(row?.score);
  const song = cleanText(board?.songName);
  if (song === undefined) {
    return null;
  }
  const item: ScoresaberScore = { song };
  const author = cleanText(board?.songAuthorName);
  if (author !== undefined) {
    item.author = author;
  }
  const pp = finiteNumber(score?.pp);
  if (pp !== undefined) {
    item.pp = pp;
  }
  const rank = nonNegativeInt(score?.rank);
  if (rank !== undefined) {
    item.rank = rank;
  }
  return item;
}

/** `/full` document. Null is an empty identity. */
export function parseScoresaberPlayer(raw: unknown): ScoresaberPlayer | null {
  return readApiPlayer(raw);
}

/**
 * Scores document.
 * Null is a failed body. An empty playerScores list is a player with no scores.
 */
export function parseScoresaberScores(raw: unknown): ScoresaberScore[] | null {
  const rows = asRecord(raw)?.playerScores;
  if (!Array.isArray(rows)) {
    return null;
  }
  const scores: ScoresaberScore[] = [];
  for (const item of rows) {
    if (scores.length >= SCORE_CAP) {
      break;
    }
    const score = readApiScore(item);
    if (score != null) {
      scores.push(score);
    }
  }
  return scores;
}

function readDumpPlayer(raw: unknown): ScoresaberPlayer | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = readId(record.id);
  if (id === undefined) {
    return null;
  }
  const player: ScoresaberPlayer = { id };
  const name = cleanText(record.name);
  if (name !== undefined) {
    player.name = name;
  }
  const pp = finiteNumber(record.pp);
  if (pp !== undefined) {
    player.pp = pp;
  }
  const rank = nonNegativeInt(record.rank);
  if (rank !== undefined) {
    player.rank = rank;
  }
  const countryRank = nonNegativeInt(record.countryRank);
  if (countryRank !== undefined) {
    player.countryRank = countryRank;
  }
  const country = cleanText(record.country);
  if (country !== undefined) {
    player.country = country;
  }
  return player;
}

function readDumpScore(raw: unknown): ScoresaberScore | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const song = cleanText(record.song);
  if (song === undefined) {
    return null;
  }
  const item: ScoresaberScore = { song };
  const author = cleanText(record.author);
  if (author !== undefined) {
    item.author = author;
  }
  const pp = finiteNumber(record.pp);
  if (pp !== undefined) {
    item.pp = pp;
  }
  const rank = nonNegativeInt(record.rank);
  if (rank !== undefined) {
    item.rank = rank;
  }
  return item;
}

/** Widget helper. Does not invent a rank when the dump omits it. */
export function scoresaberPlayer(payload: unknown): ScoresaberPlayer | null {
  return readDumpPlayer(asRecord(payload)?.player);
}

/** Widget helper. Missing scores are an empty list, not a failure. */
export function scoresaberScores(payload: unknown): ScoresaberScore[] {
  const scores = asRecord(payload)?.scores;
  if (!Array.isArray(scores)) {
    return [];
  }
  const rows: ScoresaberScore[] = [];
  for (const item of scores) {
    const score = readDumpScore(item);
    if (score != null) {
      rows.push(score);
    }
  }
  return rows;
}
