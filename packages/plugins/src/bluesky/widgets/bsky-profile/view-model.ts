import { blueskyProfile } from "../select-dump.js";

export const NO_PROFILE = "No profile";

export type ProfileStat = {
  label: string;
  value: number;
};

export type ProfileViewModel = {
  empty: boolean;
  title: string;
  handle?: string;
  avatarUrl?: string;
  stats: readonly ProfileStat[];
};

export function profileViewModel(payload: unknown): ProfileViewModel {
  const profile = blueskyProfile(payload);
  if (profile == null) {
    return { empty: true, title: NO_PROFILE, stats: [] };
  }
  const stats: ProfileStat[] = [];
  if (profile.followersCount !== undefined) {
    stats.push({ label: "Followers", value: profile.followersCount });
  }
  if (profile.followsCount !== undefined) {
    stats.push({ label: "Follows", value: profile.followsCount });
  }
  if (profile.postsCount !== undefined) {
    stats.push({ label: "Posts", value: profile.postsCount });
  }
  const model: ProfileViewModel = {
    empty: false,
    title: profile.displayName ?? profile.handle,
    handle: profile.handle,
    stats,
  };
  const avatar = profile.avatar;
  if (typeof avatar === "string" && avatar.startsWith("https://")) {
    model.avatarUrl = avatar;
  }
  return model;
}
