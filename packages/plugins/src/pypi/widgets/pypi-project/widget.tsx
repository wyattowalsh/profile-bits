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
import type { ProjectViewModel } from "./view-model.js";

export function ProjectWidget(
  props: ProjectViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stack gap={8}>
            <Text size={16}>{props.title}</Text>
            {props.description !== undefined ? (
              <Muted size={12}>{props.description}</Muted>
            ) : null}
            <Row gap={12}>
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
