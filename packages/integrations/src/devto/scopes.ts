/** Public DEV REST. No scopes and no Marketplace inputs. */
export const DEVTO_SCOPES = [] as const;

export type DevtoScope = (typeof DEVTO_SCOPES)[number];
