import { Empty, Frame, List, Stack, Text, Theme } from "@profile-bits/bits";
import type { TopReposOptions } from "@profile-bits/core";
import type { WidgetTheme } from "@profile-bits/renderer";

export const NO_REPOSITORIES = "No repositories";
const NO_PINNED_REPOSITORIES = "No pinned repositories";

export type TopReposItem = {
  title: string;
  meta: string;
};

export function TopReposWidget({
  items,
  empty = false,
  source = "stars",
  theme = "dark",
}: {
  items: readonly TopReposItem[];
  empty?: boolean;
  source?: TopReposOptions["source"];
  theme?: WidgetTheme;
}) {
  const pinned = source === "pinned";
  return (
    <Theme theme={theme}>
      <Frame>
        <Stack gap={6}>
          <Text size={14}>{pinned ? "Pinned repositories" : "Top repos"}</Text>
          {empty || items.length === 0 ? (
            <Empty>{pinned ? NO_PINNED_REPOSITORIES : NO_REPOSITORIES}</Empty>
          ) : (
            <List items={items} />
          )}
        </Stack>
      </Frame>
    </Theme>
  );
}
