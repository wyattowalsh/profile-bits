import { useBitTheme } from "./Theme.js";

export type TimelineEvent = {
  readonly label: string;
  readonly time?: string;
};

export type TimelineItem = {
  readonly title: string;
  readonly meta?: string;
};

export type TimelineProps = {
  readonly gap?: number;
} & (
  | { readonly events: readonly TimelineEvent[] }
  | { readonly items: readonly TimelineItem[] }
);

const TIMELINE_MARK = "\u25CF";

function hasTime(time: string | undefined): time is string {
  return time !== undefined && time !== "";
}

export function Timeline(props: TimelineProps) {
  const theme = useBitTheme();
  const { gap = 6 } = props;
  const events =
    "events" in props
      ? props.events
      : props.items.map((item) => ({ label: item.title, time: item.meta }));
  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        gap,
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
