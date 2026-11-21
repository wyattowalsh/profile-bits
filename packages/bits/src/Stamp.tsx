import { useBitTheme } from "./Theme.js";

export type StampProps = {
  readonly value: string;
  readonly timezone?: string;
};

const STAMP_TIMEZONE_DEFAULT = "UTC";

const STAMP_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
};

function part(
  parts: readonly Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
): string {
  return parts.find((entry) => entry.type === type)?.value ?? "";
}

function stampFormatter(timeZone: string): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat("en-US", { ...STAMP_FORMAT, timeZone });
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      ...STAMP_FORMAT,
      timeZone: STAMP_TIMEZONE_DEFAULT,
    });
  }
}

function formatStamp(value: string, timeZone: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const parts = stampFormatter(timeZone).formatToParts(date);
  return `${part(parts, "year")}-${part(parts, "month")}-${part(parts, "day")}`;
}

export function Stamp({
  value,
  timezone = STAMP_TIMEZONE_DEFAULT,
}: StampProps) {
  const theme = useBitTheme();
  return (
    <span
      tw="flex"
      style={{
        color: theme.muted,
        fontFamily: theme.font,
        fontSize: 12,
        fontWeight: 400,
      }}
    >
      {formatStamp(value, timezone)}
    </span>
  );
}
