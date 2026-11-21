/**
 * Hugging Face public API. Auth none. Never Authorization.
 */
import { HUGGINGFACE_AUTH } from "../../../core/src/catalog/huggingface.ts";

export { HUGGINGFACE_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertHuggingfaceActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function huggingfaceAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function huggingfaceRequiresAuthorization(): boolean {
  return HUGGINGFACE_AUTH !== "none";
}
