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
        {props.empty || props.avatar === undefined ? (
          <Text size={16}>{props.empty ? props.title : "No profile data"}</Text>
        ) : (
          <Row gap={8}>
            <Image
              src={props.avatar}
              alt={props.title}
              width={64}
              height={64}
            />
            <Stack gap={2}>
              <Text size={16}>{props.title}</Text>
              {props.handle !== props.title ? (
                <Muted>{props.handle}</Muted>
              ) : null}
            </Stack>
          </Row>
        )}
      </Frame>
    </Theme>
  );
}
