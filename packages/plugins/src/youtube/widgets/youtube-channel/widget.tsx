import { Frame, Image, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { ChannelViewModel } from "./view-model.js";

export function ChannelWidget(
  props: ChannelViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Image
            src={props.image}
            alt={props.name ?? ""}
            width={64}
            height={64}
          />
        )}
        {!props.empty && props.name !== undefined ? (
          <Text size={16}>{props.name}</Text>
        ) : null}
      </Frame>
    </Theme>
  );
}
