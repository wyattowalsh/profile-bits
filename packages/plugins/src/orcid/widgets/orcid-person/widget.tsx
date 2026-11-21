import { Frame, Row, Stack, Stat, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { OrcidPersonViewModel } from "./view-model.js";

export function OrcidPersonWidget(
  props: OrcidPersonViewModel & { theme?: WidgetTheme },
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
              {props.works !== undefined ? (
                <Stat label="Works" value={props.works} />
              ) : null}
            </Row>
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
