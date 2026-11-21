import { Frame, Muted, Ring, Row, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { ProfileViewModel } from "./view-model.js";

export function ProfileWidget(
  props: ProfileViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Row gap={12}>
            <Ring value={props.value} />
            <Muted>{props.handle}</Muted>
          </Row>
        )}
      </Frame>
    </Theme>
  );
}
