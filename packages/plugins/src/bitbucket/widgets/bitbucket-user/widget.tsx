import { Frame, Image, Row, Stack, Text, Theme } from "@profile-bits/bits";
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
            {props.avatar !== undefined ? (
              <Image
                src={props.avatar}
                alt={props.name}
                width={64}
                height={64}
              />
            ) : null}
            <Stack gap={4}>
              <Text size={16}>{props.name}</Text>
            </Stack>
          </Row>
        )}
      </Frame>
    </Theme>
  );
}
