import { launchpadPpas } from "../../../../../integrations/src/launchpad/payload.ts";

export const NO_PPAS = "No ppas data";

const LIMIT = 4;

export type LaunchpadPpaItem = {
  readonly title: string;
  readonly meta?: string;
};

export type LaunchpadPpasViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; items: readonly LaunchpadPpaItem[] };

export function launchpadPpasViewModel(
  payload: unknown,
): LaunchpadPpasViewModel {
  const ppas = launchpadPpas(payload);
  if (ppas === undefined || ppas.length < 1) {
    return { empty: true, title: NO_PPAS };
  }
  return {
    empty: false,
    title: "",
    items: ppas.slice(0, LIMIT).map((ppa) => {
      const item: LaunchpadPpaItem = {
        title: ppa.displayName ?? ppa.name,
      };
      if (ppa.description !== undefined) {
        item.meta = ppa.description;
      }
      return item;
    }),
  };
}
