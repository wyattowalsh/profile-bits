import {
  Calendar,
  Frame,
  Muted,
  Rank,
  Row,
  Stack,
  Text,
  Theme,
} from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { ContestsViewModel } from "./view-model.js";

export function ContestsWidget(
  props: ContestsViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Row gap={12}>
            <Stack gap={4}>
              {props.place !== undefined ? <Rank rank={props.place} /> : null}
              <Muted>{props.contestName}</Muted>
            </Stack>
            <Calendar monthLabel={props.monthLabel} days={props.days} />
          </Row>
        )}
      </Frame>
    </Theme>
  );
}
