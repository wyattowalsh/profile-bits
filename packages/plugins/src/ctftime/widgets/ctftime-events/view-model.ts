import { ctftimeEvents } from "../../../../../integrations/src/ctftime/payload.ts";

export const NO_EVENTS = "No events";

export type EventsViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      events: readonly { label: string; time?: string }[];
    };

export function eventsViewModel(payload: unknown): EventsViewModel {
  const events = ctftimeEvents(payload);
  if (events.length < 1) {
    return { empty: true, title: NO_EVENTS };
  }
  return {
    empty: false,
    title: "",
    events: events.map((event) =>
      event.time === undefined
        ? { label: event.label }
        : { label: event.label, time: event.time },
    ),
  };
}
