import { readableInk } from "@profile-bits/themes";
import { useBitTheme } from "./Theme.js";

export type CalendarDay = {
  readonly n: number;
  readonly count?: number;
};

export type CalendarProps = {
  readonly monthLabel: string;
  readonly days: readonly CalendarDay[];
};

const CALENDAR_COLUMNS = 7;
const CALENDAR_CELL = 22;

function dayLabel(n: number): string {
  if (!Number.isFinite(n)) {
    return "";
  }
  return String(Math.trunc(n));
}

function dayIsHot(count: number | undefined): boolean {
  return typeof count === "number" && Number.isFinite(count) && count > 0;
}

export function Calendar({ monthLabel, days }: CalendarProps) {
  const theme = useBitTheme();
  const hotInk = readableInk(theme.accent, theme.bg);
  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        width: "100%",
      }}
    >
      <span
        tw="flex"
        style={{
          color: theme.text,
          fontFamily: theme.font,
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        {monthLabel}
      </span>
      <div
        tw="w-full"
        style={{
          display: "grid",
          width: "100%",
          gridTemplateColumns: `repeat(${String(CALENDAR_COLUMNS)}, 1fr)`,
          gap: 4,
        }}
      >
        {days.map((day, index) => {
          const label = dayLabel(day.n);
          const hot = dayIsHot(day.count);
          return (
            <div
              key={`${label}:${String(index)}`}
              tw="flex"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: CALENDAR_CELL,
                borderRadius: 2,
                backgroundColor: hot ? theme.accent : theme.card,
                color: hot ? hotInk : theme.text,
                fontFamily: theme.font,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {label}
            </div>
          );
        })}
      </div>
    </div>
  );
}
