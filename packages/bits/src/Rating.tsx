import { useBitTheme } from "./Theme.js";

export type RatingProps = {
  readonly value: number;
  /** The grouped fill and outline scale. Takes precedence when both scales are supplied. */
  readonly max?: number;
  /** The individual-star scale with nearest-star rounding. */
  readonly outOf?: number;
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

function clampFilled(value: number, total: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(total, Math.max(0, value));
}

/** Count filled stars after rounding to the nearest star on the given scale. */
export function ratingFilled(
  value: number,
  outOf = RATING_MAX_DEFAULT,
): number {
  return clampFilled(Math.round(value), ratingTotal(outOf));
}

export function Rating({ value, max, outOf }: RatingProps) {
  const theme = useBitTheme();
  if (max === undefined && outOf !== undefined && Number.isFinite(outOf)) {
    const marks = Math.max(1, Math.floor(outOf));
    const filled = ratingFilled(value, marks);
    return (
      <div
        tw="flex flex-row"
        style={{ display: "flex", flexDirection: "row", gap: 2 }}
      >
        {Array.from({ length: marks }, (_, index) => (
          <span
            key={String(index)}
            style={{
              color: index < filled ? theme.accent : theme.border,
              fontFamily: theme.font,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            {RATING_MARK}
          </span>
        ))}
      </div>
    );
  }

  const total = ratingTotal(max ?? outOf ?? RATING_MAX_DEFAULT);
  const filled = clampFilled(Math.floor(value), total);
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
