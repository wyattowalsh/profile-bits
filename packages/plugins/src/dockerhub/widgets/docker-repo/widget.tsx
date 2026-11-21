import { Frame, Stack, Stat, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { RepoViewModel } from "./view-model.js";

export function RepoWidget(props: RepoViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stack gap={4}>
            <Text size={16}>{props.name}</Text>
            {props.stars !== undefined ? (
              <Stat label="Stars" value={props.stars} />
            ) : null}
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
