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
import type { PackageViewModel } from "./view-model.js";

export function PackageWidget({
  empty,
  title,
  version,
  license,
  description,
  theme = "dark",
}: PackageViewModel & { theme?: WidgetTheme }) {
  return (
    <Theme theme={theme}>
      <Frame>
        {empty ? (
          <Text size={16}>{title}</Text>
        ) : (
          <Stack gap={8}>
            {title !== "" ? <Text size={16}>{title}</Text> : null}
            <Row gap={16}>
              {version !== undefined ? (
                <Stat label="latest" value={version} />
              ) : null}
              {license !== undefined ? (
                <Stat label="license" value={license} />
              ) : null}
            </Row>
            {description !== undefined ? <Muted>{description}</Muted> : null}
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
