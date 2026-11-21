import {
  type CodeforcesContest,
  codeforcesContests,
} from "../../../../../integrations/src/codeforces/payload.ts";

export const NO_CONTESTS = "No contests";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export type ContestDay = {
  readonly n: number;
  readonly count?: number;
};

export type ContestsViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      contestName: string;
      monthLabel: string;
      days: readonly ContestDay[];
      place?: number;
    };

function latestContest(
  contests: readonly CodeforcesContest[],
): CodeforcesContest | undefined {
  let latest: CodeforcesContest | undefined;
  for (const contest of contests) {
    if (
      latest === undefined ||
      contest.ratingUpdateTimeSeconds >= latest.ratingUpdateTimeSeconds
    ) {
      latest = contest;
    }
  }
  return latest;
}

function monthCells(
  year: number,
  monthIndex: number,
  contests: readonly CodeforcesContest[],
): ContestDay[] {
  const last = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const counts = new Map<number, number>();
  for (const contest of contests) {
    const date = new Date(contest.ratingUpdateTimeSeconds * 1000);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== monthIndex) {
      continue;
    }
    const day = date.getUTCDate();
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const days: ContestDay[] = [];
  for (let n = 1; n <= last; n += 1) {
    const count = counts.get(n);
    if (count !== undefined && count > 0) {
      days.push({ n, count });
    } else {
      days.push({ n });
    }
  }
  return days;
}

export function contestsViewModel(payload: unknown): ContestsViewModel {
  const contests = codeforcesContests(payload);
  const latest = latestContest(contests);
  if (latest === undefined) {
    return { empty: true, title: NO_CONTESTS };
  }
  const date = new Date(latest.ratingUpdateTimeSeconds * 1000);
  const year = date.getUTCFullYear();
  const monthIndex = date.getUTCMonth();
  const label = MONTHS[monthIndex];
  if (label === undefined) {
    return { empty: true, title: NO_CONTESTS };
  }
  const model: {
    empty: false;
    title: string;
    contestName: string;
    monthLabel: string;
    days: ContestDay[];
    place?: number;
  } = {
    empty: false,
    title: "",
    contestName: latest.contestName,
    monthLabel: `${label} ${String(year)}`,
    days: monthCells(year, monthIndex, contests),
  };
  if (latest.rank !== undefined) {
    model.place = latest.rank;
  }
  return model;
}
