import { Frame, Row, Stack, Stat, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { OsfUserViewModel } from "./view-model.js";

export function OsfUserWidget(
  props: OsfUserViewModel & { theme?: WidgetTheme },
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
              {props.name !== undefined ? (
                <Stat label="Name" value={props.name} />
              ) : null}
              {props.nodes !== undefined ? (
                <Stat label="Nodes" value={props.nodes} />
              ) : null}
            </Row>
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
