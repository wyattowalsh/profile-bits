import { Frame, Ring, Row, Stat, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { HonorViewModel } from "./view-model.js";

export function HonorWidget(props: HonorViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Row gap={16}>
            {props.ring !== undefined ? (
              <Ring value={props.ring} size={72} />
            ) : null}
            <Stat label="Honor" value={props.honor} />
          </Row>
        )}
      </Frame>
    </Theme>
  );
}
