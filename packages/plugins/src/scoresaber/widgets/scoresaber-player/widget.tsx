import { Frame, Muted, Rank, Row, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { PlayerViewModel } from "./view-model.js";

export function PlayerWidget(props: PlayerViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Row gap={12}>
            <Rank rank={props.rank} />
            {props.detail === undefined ? null : <Muted>{props.detail}</Muted>}
          </Row>
        )}
      </Frame>
    </Theme>
  );
}
