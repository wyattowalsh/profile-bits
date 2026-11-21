import { Frame, Row, Stack, Stat, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { LaunchpadUserViewModel } from "./view-model.js";

export function LaunchpadUserWidget(
  props: LaunchpadUserViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stack gap={4}>
            <Row gap={16}>
              <Stat label="Name" value={props.name} />
              {props.karma !== undefined ? (
                <Stat label="Karma" value={props.karma} />
              ) : null}
            </Row>
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
