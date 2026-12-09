import { Frame, Sparkline, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { HistoryViewModel } from "./view-model.js";

export function HistoryWidget(
  props: HistoryViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Sparkline
            values={props.values}
            label={props.title === "" ? undefined : props.title}
          />
        )}
      </Frame>
    </Theme>
  );
}
