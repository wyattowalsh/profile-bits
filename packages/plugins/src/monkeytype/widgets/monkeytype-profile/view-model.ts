import {
  monkeytypePbs,
  monkeytypeProfile,
} from "../../../../../integrations/src/monkeytype/payload.ts";

export const NO_PROFILE = "No profile";

export type ProfileStat = { readonly label: string; readonly value: number };

export type ProfileViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      name: string;
      stats: readonly ProfileStat[];
    };

export function profileViewModel(payload: unknown): ProfileViewModel {
  const profile = monkeytypeProfile(payload);
  if (profile == null) {
    return { empty: true, title: NO_PROFILE };
  }
  const stats: ProfileStat[] = [];
  if (profile.completedTests !== undefined) {
    stats.push({ label: "Tests", value: profile.completedTests });
  }
  if (profile.xp !== undefined) {
    stats.push({ label: "XP", value: profile.xp });
  }
  if (profile.streak !== undefined) {
    stats.push({ label: "Streak", value: profile.streak });
  }
  const wpms = monkeytypePbs(payload).map((pb) => pb.wpm);
  if (wpms.length > 0) {
    stats.push({ label: "WPM", value: Math.max(...wpms) });
  }
  if (stats.length < 1) {
    return { empty: true, title: NO_PROFILE };
  }
  return { empty: false, title: "", name: profile.name, stats };
}
