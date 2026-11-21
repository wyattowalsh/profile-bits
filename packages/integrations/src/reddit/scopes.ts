/** Public Reddit JSON. Empty is valid. */
export const REDDIT_SCOPES = [] as const;

export type RedditScope = (typeof REDDIT_SCOPES)[number];
