import { Frame, List, Quote, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { ReactNode } from "react";
import type { StoriesViewModel } from "./view-model.js";

function storiesBody(props: StoriesViewModel): ReactNode {
  if (props.empty) {
    return <Text size={16}>{props.title}</Text>;
  }
  switch (props.kind) {
    case "quote":
      return <Quote text={props.text} attribution={props.attribution} />;
    case "list":
      return <List items={props.items} />;
    default: {
      const unreachable: never = props;
      return unreachable;
    }
  }
}

export function StoriesWidget(
  props: StoriesViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>{storiesBody(props)}</Frame>
    </Theme>
  );
}
