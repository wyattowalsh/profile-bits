import { ctftimeUser } from "../../../../../integrations/src/ctftime/payload.ts";

export const NO_USER = "No user data";

export type UserViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; label: string; value: string | number };

export function userViewModel(payload: unknown): UserViewModel {
  const user = ctftimeUser(payload);
  if (user?.rating !== undefined) {
    return { empty: false, title: "", label: "Rating", value: user.rating };
  }
  if (user?.nickname !== undefined) {
    return { empty: false, title: "", label: "Name", value: user.nickname };
  }
  return { empty: true, title: NO_USER };
}
