import { Frame, Stat, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { UserViewModel } from "./view-model.js";

export function UserWidget(props: UserViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stat label={props.label} value={props.value} />
        )}
      </Frame>
    </Theme>
  );
}
