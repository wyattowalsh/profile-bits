import {
  Frame,
  Muted,
  Row,
  Stack,
  Stat,
  Text,
  Theme,
} from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { KarmaViewModel } from "./view-model.js";

export function KarmaWidget({
  empty,
  title,
  user,
  karma,
  theme = "dark",
}: KarmaViewModel & { theme?: WidgetTheme }) {
  const showStat = !empty && user !== undefined && karma !== undefined;
  return (
    <Theme theme={theme}>
      <Frame>
        {showStat ? (
          <Stack gap={4}>
            <Row gap={8}>
              <Stat label="Karma" value={karma} />
            </Row>
            <Muted>{user}</Muted>
          </Stack>
        ) : (
          <Text size={16}>{title}</Text>
        )}
      </Frame>
    </Theme>
  );
}
