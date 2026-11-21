import { Frame, List, Stack, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { ProjectsViewModel } from "./view-model.js";

export function ProjectsWidget(
  props: ProjectsViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stack gap={4}>
            <List items={props.items} />
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
