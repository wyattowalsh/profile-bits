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
import type { SourcehutUserViewModel } from "./view-model.js";

export function SourcehutUserWidget(
  props: SourcehutUserViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stack gap={4}>
            <Row gap={16}>
              <Stat label="User" value={props.label} />
              {props.repoCount !== undefined ? (
                <Stat label="Repos" value={props.repoCount} />
              ) : null}
            </Row>
            {props.detail !== undefined ? <Muted>{props.detail}</Muted> : null}
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
