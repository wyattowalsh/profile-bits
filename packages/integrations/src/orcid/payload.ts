/**
 * ORCID public record payload.
 * Widgets select the person and works. No HTTP.
 */

export type OrcidPerson = {
  orcid: string;
  name?: string;
};

export type OrcidWork = {
  title: string;
  year?: string;
  type?: string;
};

export type OrcidDump = {
  person: OrcidPerson;
  works?: readonly OrcidWork[];
};

function clean(value: string | null | undefined): string | undefined {
  if (value == null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function asList(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (value == null) {
    return [];
  }
  return [value];
}

function textOf(node: unknown): string | undefined {
  if (typeof node === "string") {
    return clean(node);
  }
  const record = asRecord(node);
  if (record == null) {
    return undefined;
  }
  if (typeof record.value === "string") {
    return clean(record.value);
  }
  if (typeof record.content === "string") {
    return clean(record.content);
  }
  return undefined;
}

function readPerson(raw: unknown): OrcidPerson | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const orcid = clean(
    typeof record.orcid === "string" ? record.orcid : undefined,
  );
  if (orcid === undefined) {
    return null;
  }
  const person: OrcidPerson = { orcid };
  const name = clean(typeof record.name === "string" ? record.name : undefined);
  if (name !== undefined) {
    person.name = name;
  }
  return person;
}

function readWork(raw: unknown): OrcidWork | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const titleNode = asRecord(record.title);
  const title =
    textOf(titleNode?.title) ??
    textOf(record.title) ??
    clean(typeof record.title === "string" ? record.title : undefined);
  if (title === undefined) {
    return null;
  }
  const work: OrcidWork = { title };
  const type =
    textOf(record.type) ??
    clean(typeof record.type === "string" ? record.type : undefined);
  if (type !== undefined) {
    work.type = type;
  }
  const date = asRecord(record["publication-date"]);
  const year =
    textOf(date?.year) ??
    clean(typeof record.year === "string" ? record.year : undefined);
  if (year !== undefined) {
    work.year = year;
  }
  return work;
}

function personFromRecord(root: Record<string, unknown>): OrcidPerson | null {
  const identifier = asRecord(root["orcid-identifier"]);
  const path = clean(
    typeof identifier?.path === "string" ? identifier.path : undefined,
  );
  if (path === undefined) {
    return readPerson(root.person);
  }
  const nameNode = asRecord(asRecord(root.person)?.name);
  const credit = textOf(nameNode?.["credit-name"]);
  const given = textOf(nameNode?.["given-names"]);
  const family = textOf(nameNode?.["family-name"]);
  const joined = [given, family]
    .filter((part): part is string => part !== undefined)
    .join(" ");
  const name = credit ?? (joined.length > 0 ? joined : undefined);
  const person: OrcidPerson = { orcid: path };
  if (name !== undefined) {
    person.name = name;
  }
  return person;
}

function worksFromRecord(
  root: Record<string, unknown>,
): OrcidWork[] | undefined {
  if ("works" in root && Array.isArray(root.works)) {
    const rows: OrcidWork[] = [];
    for (const item of root.works) {
      const work = readWork(item);
      if (work != null) {
        rows.push(work);
      }
    }
    return rows;
  }
  const activities = asRecord(root["activities-summary"]);
  if (activities == null || activities.works == null) {
    return undefined;
  }
  const groups = asList(asRecord(activities.works)?.group);
  const rows: OrcidWork[] = [];
  for (const group of groups) {
    for (const summary of asList(asRecord(group)?.["work-summary"])) {
      const work = readWork(summary);
      if (work != null) {
        rows.push(work);
      }
    }
  }
  return rows;
}

/** Public record. Null is an empty identity. */
export function parseOrcidRecord(raw: unknown): OrcidDump | null {
  const root = asRecord(raw);
  if (root == null) {
    return null;
  }
  const person = personFromRecord(root);
  if (person == null) {
    return null;
  }
  const dump: OrcidDump = { person };
  const works = worksFromRecord(root);
  if (works !== undefined) {
    dump.works = works;
  }
  return dump;
}

/** Widget helper. Does not invent a name when the dump omits it. */
export function orcidPerson(payload: unknown): OrcidPerson | null {
  return readPerson(asRecord(payload)?.person);
}

/**
 * Widget helper.
 * Undefined when the dump omits works. An empty list is present.
 */
export function orcidWorks(payload: unknown): readonly OrcidWork[] | undefined {
  const record = asRecord(payload);
  if (record == null || !("works" in record)) {
    return undefined;
  }
  if (!Array.isArray(record.works)) {
    return undefined;
  }
  const rows: OrcidWork[] = [];
  for (const item of record.works) {
    const work = readWork(item);
    if (work != null) {
      rows.push(work);
    }
  }
  return rows;
}
