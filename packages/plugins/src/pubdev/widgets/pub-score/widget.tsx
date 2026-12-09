import {
  Frame,
  Muted,
  Ring,
  Row,
  Stack,
  Text,
  Theme,
} from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { CardModel } from "./view-model.js";

export function Card(props: CardModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Row gap={12}>
            <Ring value={props.score} />
            <Stack gap={4}>
              <Text size={16}>{props.title}</Text>
              <Muted>Pub points</Muted>
            </Stack>
          </Row>
        )}
      </Frame>
    </Theme>
  );
}
