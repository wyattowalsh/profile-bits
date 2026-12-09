import { scoresaberScores } from "../../../../../integrations/src/scoresaber/payload.ts";

export const NO_SCORES = "No scores data";

export type ScoreItem = {
  readonly title: string;
  readonly meta?: string;
};

export type ScoresViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; items: readonly ScoreItem[] };

function metaFor(
  pp: number | undefined,
  rank: number | undefined,
): string | undefined {
  const parts: string[] = [];
  if (pp !== undefined) {
    parts.push(`${String(pp)} pp`);
  }
  if (rank !== undefined) {
    parts.push(`#${String(rank)}`);
  }
  if (parts.length < 1) {
    return undefined;
  }
  return parts.join(" · ");
}

export function scoresViewModel(payload: unknown): ScoresViewModel {
  const scores = scoresaberScores(payload);
  if (scores.length < 1) {
    return { empty: true, title: NO_SCORES };
  }
  const items: ScoreItem[] = [];
  for (const score of scores.slice(0, 5)) {
    const meta = metaFor(score.pp, score.rank);
    if (meta === undefined) {
      items.push({ title: score.song });
    } else {
      items.push({ title: score.song, meta });
    }
  }
  return { empty: false, title: "", items };
}
