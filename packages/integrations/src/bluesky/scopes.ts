/** Public AppView. No scopes and no Marketplace inputs. */
export const BLUESKY_SCOPES = [] as const;

export type BlueskyScope = (typeof BLUESKY_SCOPES)[number];
