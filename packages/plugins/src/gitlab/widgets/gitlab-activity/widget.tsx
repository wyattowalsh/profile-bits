import { Calendar, Frame, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { ActivityViewModel } from "./view-model.js";

export function ActivityWidget(
  props: ActivityViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Calendar monthLabel={props.monthLabel} days={props.days} />
        )}
      </Frame>
    </Theme>
  );
}
