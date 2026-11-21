/**
 * Integration-level client inputs. The HN username is yaml `user` on the pack,
 * parsed by the catalog schema, not an Action input.
 */
import * as z from "zod";

export const HackernewsInputsSchema = z.strictObject({});

export type HackernewsInputs = z.infer<typeof HackernewsInputsSchema>;

export const HACKERNEWS_INPUT_DEFAULTS = {} as const satisfies HackernewsInputs;
