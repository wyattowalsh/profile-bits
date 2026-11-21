import { youtubeUploads } from "../../../../../integrations/src/youtube/payload.ts";

export const NO_UPLOADS = "No uploads";

export type UploadsViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; values: readonly number[] };

export function uploadsViewModel(payload: unknown): UploadsViewModel {
  const values = youtubeUploads(payload);
  if (values === undefined || values.length < 1) {
    return { empty: true, title: NO_UPLOADS };
  }
  return { empty: false, title: "", values };
}
