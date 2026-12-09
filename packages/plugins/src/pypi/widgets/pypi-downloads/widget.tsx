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
import type { DownloadsViewModel } from "./view-model.js";

const counts = new Intl.NumberFormat("en-US");

export function DownloadsWidget(
  props: DownloadsViewModel & { theme?: WidgetTheme },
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
            <Muted size={12}>Downloads</Muted>
            <Row gap={16}>
              {props.periods.map(({ label, value }) => (
                <Stat key={label} label={label} value={counts.format(value)} />
              ))}
            </Row>
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
