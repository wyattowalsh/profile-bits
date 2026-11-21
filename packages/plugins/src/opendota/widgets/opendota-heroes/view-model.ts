import { opendotaHeroes } from "../../../../../integrations/src/opendota/payload.ts";

export const NO_HEROES = "No heroes data";

const ROW_CAP = 5;

export type HeroesViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      headers: readonly string[];
      rows: readonly (readonly string[])[];
    };

export function heroesViewModel(payload: unknown): HeroesViewModel {
  const heroes = [...opendotaHeroes(payload)].sort((left, right) => {
    const leftGames = left.games ?? -1;
    const rightGames = right.games ?? -1;
    return rightGames - leftGames;
  });
  if (heroes.length < 1) {
    return { empty: true, title: NO_HEROES };
  }
  const rows = heroes.slice(0, ROW_CAP).map((hero) => {
    const label = hero.name ?? String(hero.heroId);
    return [
      label,
      hero.games === undefined ? "" : String(hero.games),
      hero.win === undefined ? "" : String(hero.win),
    ];
  });
  return {
    empty: false,
    title: "",
    headers: ["Hero", "Games", "Wins"],
    rows,
  };
}
