import { Frame, Text, Theme, Timeline } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { EventsViewModel } from "./view-model.js";

export function EventsWidget(props: EventsViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Timeline events={props.events} />
        )}
      </Frame>
    </Theme>
  );
}
