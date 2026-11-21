import { useBitTheme } from "./Theme.js";

export type PercentLabelProps = {
  readonly value: number;
  readonly digits?: number;
};

const PERCENT_DIGITS_DEFAULT = 1;
const PERCENT_DIGITS_MAX = 6;

function percentDigits(digits: number): number {
  if (!Number.isFinite(digits)) {
    return PERCENT_DIGITS_DEFAULT;
  }
  return Math.min(PERCENT_DIGITS_MAX, Math.max(0, Math.trunc(digits)));
}

function formatPercent(value: number, digits: number): string {
  if (!Number.isFinite(value)) {
    return "\u2014";
  }
  const text = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: percentDigits(digits),
    useGrouping: false,
  }).format(value);
  return `${text}%`;
}

export function PercentLabel({
  value,
  digits = PERCENT_DIGITS_DEFAULT,
}: PercentLabelProps) {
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
      {formatPercent(value, digits)}
    </span>
  );
}
