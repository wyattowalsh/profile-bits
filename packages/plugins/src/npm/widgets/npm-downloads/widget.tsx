import { Frame, Sparkline, Stack, Stat, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { DownloadsViewModel } from "./view-model.js";

export function DownloadsWidget({
  empty,
  title,
  total,
  values,
  theme = "dark",
}: DownloadsViewModel & { theme?: WidgetTheme }) {
  return (
    <Theme theme={theme}>
      <Frame>
        {empty ? (
          <Text size={16}>{title}</Text>
        ) : (
          <Stack gap={8}>
            <Stat label="Downloads" value={total} />
            <Sparkline values={values} label="last month" height={56} />
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
