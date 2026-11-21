import { Calendar, Frame, Muted, Stack, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { CalendarViewModel } from "./view-model.js";

export function CalendarWidget(
  props: CalendarViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stack gap={4}>
            <Muted>{props.label}</Muted>
            <Calendar monthLabel={props.monthLabel} days={props.days} />
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
