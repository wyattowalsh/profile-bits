import { Frame, Table, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { S2AuthorViewModel } from "./view-model.js";

export function S2AuthorWidget(
  props: S2AuthorViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Table headers={props.headers} rows={props.rows} />
        )}
      </Frame>
    </Theme>
  );
}
