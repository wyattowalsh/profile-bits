import { type NpmPackageFacts, npmPackageFacts } from "../select-dump.js";

export const NO_PACKAGE = "No package data";

export type PackageViewModel = {
  empty: boolean;
  title: string;
  version?: string;
  license?: string;
  description?: string;
};

export function packageViewModel(payload: unknown): PackageViewModel {
  const facts = npmPackageFacts(payload);
  if (facts == null) {
    return { empty: true, title: NO_PACKAGE };
  }
  return viewFromFacts(facts);
}

function viewFromFacts(facts: NpmPackageFacts): PackageViewModel {
  const model: PackageViewModel = {
    empty: false,
    title: facts.name ?? "",
  };
  if (facts.version !== undefined) {
    model.version = facts.version;
  }
  if (facts.license !== undefined) {
    model.license = facts.license;
  }
  if (facts.description !== undefined) {
    model.description = facts.description;
  }
  return model;
}
