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
import type { RatingViewModel } from "./view-model.js";

export function RatingWidget(props: RatingViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stack gap={4}>
            <Row gap={16}>
              {props.rating !== undefined ? (
                <Stat label="Rating" value={props.rating} />
              ) : null}
              {props.maxRating !== undefined ? (
                <Stat label="Max" value={props.maxRating} />
              ) : null}
            </Row>
            <Muted>
              {props.rank === undefined
                ? props.handle
                : `${props.handle} · ${props.rank}`}
            </Muted>
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
