import { youtubeChannel } from "../../../../../integrations/src/youtube/payload.ts";

export const NO_CHANNEL = "No channel data";

export type ChannelViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; image: string; name?: string };

export function channelViewModel(payload: unknown): ChannelViewModel {
  const channel = youtubeChannel(payload);
  const image = channel?.thumbnailUrl;
  if (image === undefined || !image.startsWith("https://")) {
    return { empty: true, title: NO_CHANNEL };
  }
  const model: { empty: false; title: string; image: string; name?: string } = {
    empty: false,
    title: "",
    image,
  };
  if (channel?.title !== undefined) {
    model.name = channel.title;
  }
  return model;
}
