/**
 * Integration-level client inputs. The Bluesky handle is yaml `user` on the
 * pack, parsed by the catalog schema, not an Action input.
 */
import * as z from "zod";

export const BlueskyInputsSchema = z.strictObject({});

export type BlueskyInputs = z.infer<typeof BlueskyInputsSchema>;

export const BLUESKY_INPUT_DEFAULTS = {} as const satisfies BlueskyInputs;
