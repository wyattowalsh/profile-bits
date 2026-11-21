import { Frame, List, Quote, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { StoriesViewModel } from "./view-model.js";

export function StoriesWidget({
  empty,
  title,
  items,
  theme = "dark",
}: StoriesViewModel & { theme?: WidgetTheme }) {
  return (
    <Theme theme={theme}>
      <Frame>
        <StoriesBody empty={empty} title={title} items={items} />
      </Frame>
    </Theme>
  );
}

function StoriesBody({
  empty,
  title,
  items,
}: {
  empty: boolean;
  title: string;
  items: readonly { title: string; meta?: string }[];
}) {
  if (empty || items.length === 0) {
    return <Text size={16}>{title}</Text>;
  }
  const only = items.length === 1 ? items[0] : undefined;
  if (only !== undefined) {
    if (only.meta === undefined) {
      return <Quote text={only.title} />;
    }
    return <Quote text={only.title} attribution={only.meta} />;
  }
  return <List items={items} />;
}
