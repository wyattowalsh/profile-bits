import { Frame, Muted, Stack, Stat, Text, Theme } from "@profile-bits/bits";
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
          <Stack gap={4}>
            <Stat label="User" value={props.name} />
            {props.role === undefined ? null : <Muted>{props.role}</Muted>}
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
