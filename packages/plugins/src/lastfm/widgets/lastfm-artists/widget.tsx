import { Frame, List, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { ArtistsViewModel } from "./view-model.js";

export function ArtistsWidget(
  props: ArtistsViewModel & { theme?: WidgetTheme },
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
