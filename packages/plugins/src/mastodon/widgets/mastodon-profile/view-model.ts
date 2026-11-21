import { mastodonProfile } from "../../../../../integrations/src/mastodon/payload.ts";

export const EMPTY_TITLE = "No profile data";
export const NO_PROFILE = EMPTY_TITLE;

export type ProfileViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; handle: string; avatar?: string };

export function profileViewModel(payload: unknown): ProfileViewModel {
  const profile = mastodonProfile(payload);
  if (profile == null) {
    return { empty: true, title: EMPTY_TITLE };
  }
  const model: {
    empty: false;
    title: string;
    handle: string;
    avatar?: string;
  } = {
    empty: false,
    title: profile.name,
    handle: profile.handle,
  };
  if (profile.avatar !== undefined) {
    model.avatar = profile.avatar;
  }
  return model;
}
