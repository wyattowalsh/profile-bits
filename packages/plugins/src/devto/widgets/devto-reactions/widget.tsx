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
import type { ReactionsViewModel } from "./view-model.js";

export function ReactionsWidget({
  empty,
  title,
  user,
  reactions,
  theme = "dark",
}: ReactionsViewModel & { theme?: WidgetTheme }) {
  const showStat = !empty && user !== undefined && reactions !== undefined;
  return (
    <Theme theme={theme}>
      <Frame>
        {showStat ? (
          <Stack gap={4}>
            <Row gap={8}>
              <Stat label="Reactions" value={reactions} />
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
