import { discogsProfile } from "../../../../../integrations/src/discogs/payload.ts";

export const NO_PROFILE = "No profile";

export type ProfileViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      name: string;
      image?: string;
      detail?: string;
    };

export function profileViewModel(payload: unknown): ProfileViewModel {
  const profile = discogsProfile(payload);
  if (profile == null) {
    return { empty: true, title: NO_PROFILE };
  }
  const model: {
    empty: false;
    title: string;
    name: string;
    image?: string;
    detail?: string;
  } = {
    empty: false,
    title: "",
    name: profile.name ?? profile.id,
  };
  if (profile.avatarUrl !== undefined) {
    model.image = profile.avatarUrl;
  }
  if (profile.collectionCount !== undefined) {
    model.detail = `${String(profile.collectionCount)} in collection`;
  }
  return model;
}
