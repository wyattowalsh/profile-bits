import { Frame, Rank, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { RatingViewModel } from "./view-model.js";

export function RatingWidget(props: RatingViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Rank rank={props.rank} />
        )}
      </Frame>
    </Theme>
  );
}
