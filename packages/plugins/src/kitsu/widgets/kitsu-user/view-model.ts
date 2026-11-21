import { kitsuUser } from "../../../../../integrations/src/kitsu/payload.ts";

export const NO_USER = "No user";

export type UserStat = { readonly label: string; readonly value: number };

export type UserViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; name: string; stats: readonly UserStat[] };

export function userViewModel(payload: unknown): UserViewModel {
  const user = kitsuUser(payload);
  if (user == null) {
    return { empty: true, title: NO_USER };
  }
  const stats: UserStat[] = [];
  if (user.followersCount !== undefined) {
    stats.push({ label: "Followers", value: user.followersCount });
  }
  if (user.followingCount !== undefined) {
    stats.push({ label: "Following", value: user.followingCount });
  }
  if (user.ratingsCount !== undefined) {
    stats.push({ label: "Ratings", value: user.ratingsCount });
  }
  if (user.lifeSpentOnAnime !== undefined) {
    stats.push({ label: "Minutes", value: user.lifeSpentOnAnime });
  }
  if (stats.length < 1) {
    return { empty: true, title: NO_USER };
  }
  return { empty: false, title: "", name: user.name, stats };
}
