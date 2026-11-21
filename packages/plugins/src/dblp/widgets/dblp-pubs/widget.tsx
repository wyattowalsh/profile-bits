import { Frame, List, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { DblpPubsViewModel } from "./view-model.js";

export function DblpPubsWidget(
  props: DblpPubsViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <List items={props.items} />
        )}
      </Frame>
    </Theme>
  );
}
