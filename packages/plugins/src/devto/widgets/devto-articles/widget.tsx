import { Frame, List, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { ArticlesViewModel } from "./view-model.js";

export function ArticlesWidget({
  empty,
  title,
  items,
  theme = "dark",
}: ArticlesViewModel & { theme?: WidgetTheme }) {
  return (
    <Theme theme={theme}>
      <Frame>
        {empty || items.length === 0 ? (
          <Text size={16}>{title}</Text>
        ) : (
          <List items={items} />
        )}
      </Frame>
    </Theme>
  );
}
