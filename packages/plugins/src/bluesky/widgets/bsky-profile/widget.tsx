import {
  Frame,
  Image,
  Muted,
  Row,
  Stack,
  Stat,
  Text,
  Theme,
} from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { ProfileViewModel } from "./view-model.js";

export function ProfileWidget({
  empty,
  title,
  handle,
  avatarUrl,
  stats,
  theme = "dark",
}: ProfileViewModel & { theme?: WidgetTheme }) {
  const show = !empty && handle !== undefined;
  return (
    <Theme theme={theme}>
      <Frame>
        {show ? (
          <Stack gap={4}>
            <Row gap={8}>
              {avatarUrl !== undefined && avatarUrl !== "" ? (
                <Image src={avatarUrl} alt={title} width={64} height={64} />
              ) : null}
              <Stack gap={2}>
                <Text size={16}>{title}</Text>
                {handle !== title ? <Muted>{handle}</Muted> : null}
              </Stack>
            </Row>
            {stats.length > 0 ? (
              <Row gap={8}>
                {stats.map((stat) => (
                  <Stat
                    key={stat.label}
                    label={stat.label}
                    value={stat.value}
                  />
                ))}
              </Row>
            ) : null}
          </Stack>
        ) : (
          <Text size={16}>{title}</Text>
        )}
      </Frame>
    </Theme>
  );
}
