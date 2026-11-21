import { Frame, Ring, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { RingViewModel } from "./view-model.js";

export function RingWidget(props: RingViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Ring value={props.value} size={72} />
        )}
      </Frame>
    </Theme>
  );
}
