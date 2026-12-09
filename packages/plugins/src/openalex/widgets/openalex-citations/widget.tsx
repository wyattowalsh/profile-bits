import { Delta, Frame, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { CitationsViewModel } from "./view-model.js";

export function CitationsWidget(
  props: CitationsViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Delta value={props.value} />
        )}
      </Frame>
    </Theme>
  );
}
