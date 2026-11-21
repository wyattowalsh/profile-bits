import {
  s2Author,
  s2CitationDelta,
  s2Papers,
} from "../../../../../integrations/src/semanticscholar/payload.ts";

export const NO_PAPERS = "No papers data";

export type S2PapersViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; value: number; caption: string };

export function s2PapersViewModel(payload: unknown): S2PapersViewModel {
  const value = s2CitationDelta(payload);
  if (value === undefined) {
    return { empty: true, title: NO_PAPERS };
  }
  const author = s2Author(payload);
  let caption = "Citations";
  if (author?.citationCount === undefined) {
    const papers = s2Papers(payload);
    const titled = papers?.find((paper) => paper.citationCount !== undefined);
    if (titled !== undefined) {
      caption = titled.title;
    }
  }
  return { empty: false, title: "", value, caption };
}
