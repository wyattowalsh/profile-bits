/**
 * Integration-level client inputs. The DEV username is yaml `user` on the pack,
 * parsed by the catalog schema, not an Action input.
 */
import * as z from "zod";

export const DevtoInputsSchema = z.strictObject({});

export type DevtoInputs = z.infer<typeof DevtoInputsSchema>;

export const DEVTO_INPUT_DEFAULTS = {} as const satisfies DevtoInputs;
