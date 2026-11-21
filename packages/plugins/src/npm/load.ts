import {
  createNpmClient,
  type NpmFetch,
} from "../../../integrations/src/npm/client.js";
import type { NpmDump } from "../../../integrations/src/npm/payload.js";

export type NpmLoadDeps = {
  fetch?: NpmFetch;
};

/**
 * One shared dump for the npm pack. Identity is the package name.
 * Widgets do not call this.
 */
export async function loadNpmDump(
  packageName: string,
  deps: NpmLoadDeps = {},
): Promise<NpmDump> {
  const client = createNpmClient(
    deps.fetch === undefined ? {} : { fetch: deps.fetch },
  );
  return client.fetchDump(packageName);
}
