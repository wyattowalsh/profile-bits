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
import type { ProfileViewModel } from "./view-model.js";

export function ProfileWidget(
  props: ProfileViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stack gap={4}>
            <Muted>{props.name}</Muted>
            <Row gap={16}>
              {props.stats.map((stat) => (
                <Stat key={stat.label} label={stat.label} value={stat.value} />
              ))}
            </Row>
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
