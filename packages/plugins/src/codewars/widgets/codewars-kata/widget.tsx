import { Frame, List, Rating, Row, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import { KATA_RATING_MAX } from "../select-dump.js";
import type { KataViewModel } from "./view-model.js";

export function KataWidget(props: KataViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Row gap={16}>
            {props.rating !== undefined ? (
              <Rating value={props.rating} max={KATA_RATING_MAX} />
            ) : null}
            <List items={props.items} />
          </Row>
        )}
      </Frame>
    </Theme>
  );
}
