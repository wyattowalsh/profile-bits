/** Public Firebase REST. No scopes and no Marketplace inputs. */
export const HACKERNEWS_SCOPES = [] as const;

export type HackernewsScope = (typeof HACKERNEWS_SCOPES)[number];
