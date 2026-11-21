/**
 * Docs preview fixtures wrap T110 static only (auth none, used by demo).
 * Never call GitHub. Do not embed a second JSON fixture pack.
 */
import type { StaticFixtures } from "@profile-bits/integrations";

/** T310c entry: T110 static fixture payload. Auth none. Zero GitHub. */
export async function loadPreviewFixtures(): Promise<StaticFixtures> {
  const { loadPreviewFixtures: load } = await import(
    "@profile-bits/integrations"
  );
  return load();
}

/** Re-export of T110 `getStaticFixtures` (same static pack, no second JSON). */
export async function getStaticFixtures(): Promise<StaticFixtures> {
  const { getStaticFixtures: get } = await import("@profile-bits/integrations");
  return get();
}
