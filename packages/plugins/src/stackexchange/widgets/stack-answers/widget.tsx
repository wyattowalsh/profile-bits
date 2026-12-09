import { Frame, Table, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { AnswersViewModel } from "./view-model.js";

export function AnswersWidget(
  props: AnswersViewModel & { theme?: WidgetTheme },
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
