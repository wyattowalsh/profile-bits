import { speedrunUser } from "../../../../../integrations/src/speedrun/payload.ts";

export const NO_USER = "No user";

export type UserViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; name: string; role?: string };

export function userViewModel(payload: unknown): UserViewModel {
  const user = speedrunUser(payload);
  if (user == null) {
    return { empty: true, title: NO_USER };
  }
  const model: { empty: false; title: string; name: string; role?: string } = {
    empty: false,
    title: "",
    name: user.name,
  };
  if (user.role !== undefined) {
    model.role = user.role;
  }
  return model;
}
