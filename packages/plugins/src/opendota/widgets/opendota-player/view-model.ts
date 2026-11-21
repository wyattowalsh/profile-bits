import { opendotaPlayer } from "../../../../../integrations/src/opendota/payload.ts";

export const NO_PLAYER = "No player data";

export type PlayerStat = {
  readonly label: string;
  readonly value: number;
};

export type PlayerViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      name?: string;
      stats: readonly PlayerStat[];
    };

export function playerViewModel(payload: unknown): PlayerViewModel {
  const player = opendotaPlayer(payload);
  if (player == null) {
    return { empty: true, title: NO_PLAYER };
  }
  const stats: PlayerStat[] = [];
  if (player.rankTier !== undefined) {
    stats.push({ label: "Rank", value: player.rankTier });
  }
  if (player.leaderboardRank !== undefined) {
    stats.push({ label: "Leaderboard", value: player.leaderboardRank });
  }
  if (player.estimate !== undefined) {
    stats.push({ label: "MMR", value: player.estimate });
  }
  if (stats.length < 1) {
    return { empty: true, title: NO_PLAYER };
  }
  const model: {
    empty: false;
    title: string;
    name?: string;
    stats: readonly PlayerStat[];
  } = { empty: false, title: "", stats };
  if (player.name !== undefined) {
    model.name = player.name;
  }
  return model;
}
