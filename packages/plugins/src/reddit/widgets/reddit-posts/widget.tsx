import { Frame, List, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { PostsViewModel } from "./view-model.js";

export function RedditPostsWidget({
  empty,
  title,
  items,
  theme = "dark",
}: PostsViewModel & { theme?: WidgetTheme }) {
  return (
    <Theme theme={theme}>
      <Frame>
        {empty ? <Text size={16}>{title}</Text> : <List items={items} />}
      </Frame>
    </Theme>
  );
}
