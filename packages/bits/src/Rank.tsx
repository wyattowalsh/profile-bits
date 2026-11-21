import { useBitTheme } from "./Theme.js";

export type RankProps = {
  readonly rank: number;
};

function ordinalSuffix(value: number): string {
  const abs = Math.abs(value);
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return "th";
  }
  switch (abs % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

function formatRank(rank: number): string {
  if (!Number.isFinite(rank)) {
    return "\u2014";
  }
  const value = Math.trunc(rank);
  return `${String(value)}${ordinalSuffix(value)}`;
}

export function Rank({ rank }: RankProps) {
  const theme = useBitTheme();
  return (
    <span
      tw="flex"
      style={{
        color: theme.text,
        fontFamily: theme.font,
        fontSize: 14,
        fontWeight: 600,
      }}
    >
      {formatRank(rank)}
    </span>
  );
}
