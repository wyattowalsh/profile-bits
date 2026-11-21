import { Frame, Text, Theme, Timeline } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { PostsViewModel } from "./view-model.js";

export function PostsWidget(props: PostsViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Timeline events={props.events} />
        )}
      </Frame>
    </Theme>
  );
}
