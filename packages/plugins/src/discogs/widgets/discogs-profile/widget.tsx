import {
  Frame,
  Image,
  Muted,
  Row,
  Stack,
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
          <Row gap={12}>
            {props.image === undefined ? null : (
              <Image
                src={props.image}
                alt={props.name}
                width={64}
                height={64}
              />
            )}
            <Stack gap={4}>
              <Text size={16}>{props.name}</Text>
              {props.detail === undefined ? null : (
                <Muted>{props.detail}</Muted>
              )}
            </Stack>
          </Row>
        )}
      </Frame>
    </Theme>
  );
}
