import { exercismProfile } from "../../../../../integrations/src/exercism/payload.ts";

export const NO_PROFILE = "No profile";

export type ProfileViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; handle: string; value: number };

export function profileViewModel(payload: unknown): ProfileViewModel {
  const profile = exercismProfile(payload);
  if (
    profile == null ||
    profile.completed === undefined ||
    profile.total === undefined ||
    profile.total < 1
  ) {
    return { empty: true, title: NO_PROFILE };
  }
  return {
    empty: false,
    title: "",
    handle: profile.handle,
    value: (profile.completed / profile.total) * 100,
  };
}
