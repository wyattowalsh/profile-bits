/**
 * OpenDota player and heroes payloads.
 * Widgets select player stats and hero rows from the normalized dump. No HTTP.
 */

export type OpendotaPlayer = {
  id: string;
  name?: string;
  rankTier?: number;
  leaderboardRank?: number;
  estimate?: number;
};

export type OpendotaHero = {
  heroId: number;
  name?: string;
  games?: number;
  win?: number;
};

export type OpendotaDump = {
  player: OpendotaPlayer;
  heroes: readonly OpendotaHero[];
};

const HERO_CAP = 20;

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

function readPlayer(raw: unknown): OpendotaPlayer | null {
  const record = asRecord(raw);
  const profile = asRecord(record?.profile);
  if (profile == null) {
    return null;
  }
  const account = nonNegativeInt(profile.account_id);
  if (account === undefined) {
    return null;
  }
  const player: OpendotaPlayer = { id: String(account) };
  const name = cleanText(profile.personaname) ?? cleanText(profile.name);
  if (name !== undefined) {
    player.name = name;
  }
  const rankTier = finiteNumber(record?.rank_tier);
  if (rankTier !== undefined && Number.isSafeInteger(rankTier)) {
    player.rankTier = rankTier;
  }
  const leaderboardRank = nonNegativeInt(record?.leaderboard_rank);
  if (leaderboardRank !== undefined) {
    player.leaderboardRank = leaderboardRank;
  }
  const estimate = finiteNumber(asRecord(record?.mmr_estimate)?.estimate);
  if (estimate !== undefined) {
    player.estimate = estimate;
  }
  return player;
}

function readHero(raw: unknown): OpendotaHero | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const heroId = nonNegativeInt(record.hero_id);
  if (heroId === undefined || heroId < 1) {
    return null;
  }
  const hero: OpendotaHero = { heroId };
  const name = cleanText(record.localized_name);
  if (name !== undefined) {
    hero.name = name;
  }
  const games = nonNegativeInt(record.games);
  if (games !== undefined) {
    hero.games = games;
  }
  const win = nonNegativeInt(record.win);
  if (win !== undefined) {
    hero.win = win;
  }
  return hero;
}

/** Player document. Null is an empty identity. */
export function parseOpendotaPlayer(raw: unknown): OpendotaPlayer | null {
  return readPlayer(raw);
}

/**
 * Heroes array.
 * Null is a failed body. An empty array is a player with no hero rows.
 */
export function parseOpendotaHeroes(raw: unknown): OpendotaHero[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const rows: OpendotaHero[] = [];
  for (const item of raw) {
    if (rows.length >= HERO_CAP) {
      break;
    }
    const hero = readHero(item);
    if (hero != null) {
      rows.push(hero);
    }
  }
  return rows;
}

function readDumpPlayer(raw: unknown): OpendotaPlayer | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = cleanText(record.id);
  if (id === undefined || !/^\d{1,12}$/.test(id)) {
    return null;
  }
  const player: OpendotaPlayer = { id };
  const name = cleanText(record.name);
  if (name !== undefined) {
    player.name = name;
  }
  const rankTier = finiteNumber(record.rankTier);
  if (rankTier !== undefined && Number.isSafeInteger(rankTier)) {
    player.rankTier = rankTier;
  }
  const leaderboardRank = nonNegativeInt(record.leaderboardRank);
  if (leaderboardRank !== undefined) {
    player.leaderboardRank = leaderboardRank;
  }
  const estimate = finiteNumber(record.estimate);
  if (estimate !== undefined) {
    player.estimate = estimate;
  }
  return player;
}

function readDumpHero(raw: unknown): OpendotaHero | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const heroId = nonNegativeInt(record.heroId);
  if (heroId === undefined || heroId < 1) {
    return null;
  }
  const hero: OpendotaHero = { heroId };
  const name = cleanText(record.name);
  if (name !== undefined) {
    hero.name = name;
  }
  const games = nonNegativeInt(record.games);
  if (games !== undefined) {
    hero.games = games;
  }
  const win = nonNegativeInt(record.win);
  if (win !== undefined) {
    hero.win = win;
  }
  return hero;
}

/** Widget helper. Does not invent a rank when the dump omits it. */
export function opendotaPlayer(payload: unknown): OpendotaPlayer | null {
  return readDumpPlayer(asRecord(payload)?.player);
}

/** Widget helper. Missing heroes are an empty list, not a failure. */
export function opendotaHeroes(payload: unknown): OpendotaHero[] {
  const heroes = asRecord(payload)?.heroes;
  if (!Array.isArray(heroes)) {
    return [];
  }
  const rows: OpendotaHero[] = [];
  for (const item of heroes) {
    const hero = readDumpHero(item);
    if (hero != null) {
      rows.push(hero);
    }
  }
  return rows;
}
