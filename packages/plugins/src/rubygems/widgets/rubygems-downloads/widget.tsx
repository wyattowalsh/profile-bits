import { Frame, Sparkline, Stack, Text, Theme } from "@profile-bits/bits";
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
          <Stack gap={8}>
            <Text size={16}>{props.title}</Text>
            <Sparkline values={props.values} label="Downloads" height={64} />
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
