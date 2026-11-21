/**
 * Codewars widgets select from the cached user dump.
 * Extra keys MUST NOT fail. Widgets MUST NOT perform HTTP.
 */

export const KATA_RATING_MAX = 8;
export const KATA_LIST_LIMIT = 4;

/** Same shape as the bits `List` item. The barrel does not export that type. */
export type CodewarsListItem = {
  readonly title: string;
  readonly meta?: string;
};

export type HonorSelection = {
  honor: number;
  ring?: number;
};

export type KataSelection = {
  rating?: number;
  items: readonly CodewarsListItem[];
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

/** 8 kyu is 0. 8 dan is 15. Rank 0 is not a Codewars rank. */
export function codewarsRankIndex(rank: number): number | null {
  if (!Number.isInteger(rank) || rank === 0 || rank < -8 || rank > 8) {
    return null;
  }
  return rank < 0 ? rank + 8 : rank + 7;
}

export function codewarsRankPercent(rank: number): number | null {
  const index = codewarsRankIndex(rank);
  if (index == null) {
    return null;
  }
  return Math.round((index / 15) * 100);
}

export function codewarsRankRating(rank: number): number | null {
  const index = codewarsRankIndex(rank);
  if (index == null) {
    return null;
  }
  return Math.round((index / 15) * KATA_RATING_MAX);
}

function overallRank(payload: unknown): number | null {
  const dump = asDumpRecord(payload);
  const ranks = asDumpRecord(dump?.ranks);
  const overall = asDumpRecord(ranks?.overall);
  const rank = overall?.rank;
  if (typeof rank !== "number") {
    return null;
  }
  return rank;
}

export function codewarsHonor(payload: unknown): HonorSelection | null {
  const dump = asDumpRecord(payload);
  const honor = dump?.honor;
  if (typeof honor !== "number" || !Number.isFinite(honor)) {
    return null;
  }
  const rank = overallRank(payload);
  if (rank == null) {
    return { honor };
  }
  const ring = codewarsRankPercent(rank);
  if (ring == null) {
    return { honor };
  }
  return { honor, ring };
}

export function codewarsKata(payload: unknown): KataSelection | null {
  const dump = asDumpRecord(payload);
  const ranks = asDumpRecord(dump?.ranks);
  const languages = asDumpRecord(ranks?.languages);
  const items: CodewarsListItem[] = [];
  if (languages != null) {
    const rows: { title: string; meta?: string; score: number }[] = [];
    for (const [title, value] of Object.entries(languages)) {
      if (title === "") {
        continue;
      }
      const rank = asDumpRecord(value);
      if (rank == null) {
        continue;
      }
      const name = typeof rank.name === "string" ? rank.name : "";
      const score =
        typeof rank.score === "number" && Number.isFinite(rank.score)
          ? rank.score
          : Number.NEGATIVE_INFINITY;
      const row: { title: string; meta?: string; score: number } = {
        title,
        score,
      };
      if (name !== "") {
        row.meta = name;
      }
      rows.push(row);
    }
    rows.sort(
      (left, right) =>
        right.score - left.score || left.title.localeCompare(right.title),
    );
    for (const row of rows.slice(0, KATA_LIST_LIMIT)) {
      if (row.meta === undefined) {
        items.push({ title: row.title });
      } else {
        items.push({ title: row.title, meta: row.meta });
      }
    }
  }
  const rank = overallRank(payload);
  const rating = rank == null ? null : codewarsRankRating(rank);
  if (items.length === 0 && rating == null) {
    return null;
  }
  if (rating == null) {
    return { items };
  }
  return { rating, items };
}
