import { useBitTheme } from "./Theme.js";

export type RatingProps = {
  readonly value: number;
  readonly max?: number;
};

const RATING_MAX_DEFAULT = 5;
const RATING_MARK = "\u2605";
const RATING_EMPTY = "\u2606";
const RATING_NONE = "\u2014";

function ratingTotal(max: number): number {
  if (!Number.isFinite(max) || max < 1) {
    return 0;
  }
  return Math.floor(max);
}

function ratingFilled(value: number, total: number): number {
  if (!Number.isFinite(value) || total < 1) {
    return 0;
  }
  return Math.min(total, Math.max(0, Math.floor(value)));
}

export function Rating({ value, max = RATING_MAX_DEFAULT }: RatingProps) {
  const theme = useBitTheme();
  const total = ratingTotal(max);
  const filled = ratingFilled(value, total);
  const empty = total - filled;
  const ink = {
    fontFamily: theme.font,
    fontSize: 12,
    fontWeight: 600,
    lineHeight: 1,
  };
  return (
    <div
      tw="flex flex-row items-center"
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
      }}
    >
      {filled > 0 ? (
        <span tw="flex" style={{ ...ink, color: theme.accent }}>
          {RATING_MARK.repeat(filled)}
        </span>
      ) : null}
      {empty > 0 ? (
        <span tw="flex" style={{ ...ink, color: theme.muted }}>
          {RATING_EMPTY.repeat(empty)}
        </span>
      ) : null}
      {total === 0 ? (
        <span tw="flex" style={{ ...ink, color: theme.muted }}>
          {RATING_NONE}
        </span>
      ) : null}
    </div>
  );
}
