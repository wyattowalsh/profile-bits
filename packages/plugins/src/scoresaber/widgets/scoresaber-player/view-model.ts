import { scoresaberPlayer } from "../../../../../integrations/src/scoresaber/payload.ts";

export const NO_PLAYER = "No player data";

export type PlayerViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      rank: number;
      detail?: string;
    };

export function playerViewModel(payload: unknown): PlayerViewModel {
  const player = scoresaberPlayer(payload);
  if (player == null || player.rank === undefined) {
    return { empty: true, title: NO_PLAYER };
  }
  const parts: string[] = [];
  if (player.name !== undefined) {
    parts.push(player.name);
  }
  if (player.country !== undefined) {
    parts.push(player.country);
  }
  if (player.pp !== undefined) {
    parts.push(`${String(player.pp)} pp`);
  }
  const model: {
    empty: false;
    title: string;
    rank: number;
    detail?: string;
  } = { empty: false, title: "", rank: player.rank };
  if (parts.length > 0) {
    model.detail = parts.join(" · ");
  }
  return model;
}
