import { useBitTheme } from "./Theme.js";

export type TimelineEvent = {
  readonly label: string;
  readonly time?: string;
};

export type TimelineProps = {
  readonly events: readonly TimelineEvent[];
};

const TIMELINE_MARK = "\u25CF";

function hasTime(time: string | undefined): time is string {
  return time !== undefined && time !== "";
}

export function Timeline({ events }: TimelineProps) {
  const theme = useBitTheme();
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
      {events.map((event, index) => (
        <div
          key={`${event.label}:${String(index)}`}
          tw="flex flex-row items-center"
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            width: "100%",
          }}
        >
          <div
            tw="flex flex-row items-center"
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span
              tw="flex"
              style={{
                color: theme.accent,
                fontFamily: theme.font,
                fontSize: 10,
                fontWeight: 700,
              }}
            >
              {TIMELINE_MARK}
            </span>
            <span
              tw="flex"
              style={{
                color: theme.text,
                fontFamily: theme.font,
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              {event.label}
            </span>
          </div>
          {hasTime(event.time) ? (
            <span
              tw="flex"
              style={{
                color: theme.muted,
                fontFamily: theme.font,
                fontSize: 12,
                fontWeight: 400,
              }}
            >
              {event.time}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
