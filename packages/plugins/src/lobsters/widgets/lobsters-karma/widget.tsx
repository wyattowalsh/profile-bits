import { Frame, Row, Stat, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { KarmaViewModel } from "./view-model.js";

export function KarmaWidget(props: KarmaViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Row gap={16}>
            <Stat label="Karma" value={props.karma} />
          </Row>
        )}
      </Frame>
    </Theme>
  );
}
