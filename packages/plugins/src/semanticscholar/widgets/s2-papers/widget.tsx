import { Delta, Frame, Muted, Stack, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { S2PapersViewModel } from "./view-model.js";

export function S2PapersWidget(
  props: S2PapersViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stack gap={4}>
            <Delta value={props.value} />
            <Muted>{props.caption}</Muted>
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
