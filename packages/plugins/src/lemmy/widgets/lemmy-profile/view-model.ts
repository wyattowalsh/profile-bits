import { lemmyProfile } from "../../../../../integrations/src/lemmy/payload.ts";

export const EMPTY_TITLE = "No profile data";

export type ProfileViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; handle: string; avatar?: string };

export function profileViewModel(payload: unknown): ProfileViewModel {
  const profile = lemmyProfile(payload);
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
