/**
 * OSF user and nodes payloads.
 * Widgets select the user and nodes. No HTTP.
 */

export type OsfUser = {
  id: string;
  fullName?: string;
};

export type OsfNode = {
  title: string;
  category?: string;
};

export type OsfDump = {
  user: OsfUser;
  nodes?: readonly OsfNode[];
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

function readUser(raw: unknown): OsfUser | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = clean(typeof record.id === "string" ? record.id : undefined);
  if (id === undefined) {
    return null;
  }
  const attributes = asRecord(record.attributes);
  const full =
    clean(typeof record.fullName === "string" ? record.fullName : undefined) ??
    clean(
      typeof attributes?.full_name === "string"
        ? attributes.full_name
        : undefined,
    );
  const given = clean(
    typeof attributes?.given_name === "string"
      ? attributes.given_name
      : undefined,
  );
  const family = clean(
    typeof attributes?.family_name === "string"
      ? attributes.family_name
      : undefined,
  );
  const joined = [given, family]
    .filter((part): part is string => part !== undefined)
    .join(" ");
  const name = full ?? (joined.length > 0 ? joined : undefined);
  const user: OsfUser = { id };
  if (name !== undefined) {
    user.fullName = name;
  }
  return user;
}

function readNode(raw: unknown): OsfNode | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const attributes = asRecord(record.attributes);
  const title =
    clean(typeof record.title === "string" ? record.title : undefined) ??
    clean(typeof attributes?.title === "string" ? attributes.title : undefined);
  if (title === undefined) {
    return null;
  }
  const node: OsfNode = { title };
  const category =
    clean(typeof record.category === "string" ? record.category : undefined) ??
    clean(
      typeof attributes?.category === "string"
        ? attributes.category
        : undefined,
    );
  if (category !== undefined) {
    node.category = category;
  }
  return node;
}

/** User resource. Null is an empty identity. */
export function parseOsfUser(raw: unknown): OsfUser | null {
  const data = asRecord(raw)?.data;
  return readUser(data ?? raw);
}

/**
 * Nodes collection.
 * Null is a failed envelope. An empty `data` list is a user with no nodes.
 */
export function parseOsfNodes(raw: unknown): OsfNode[] | null {
  const data = asRecord(raw)?.data;
  if (!Array.isArray(data)) {
    return null;
  }
  const nodes: OsfNode[] = [];
  for (const item of data) {
    const node = readNode(item);
    if (node != null) {
      nodes.push(node);
    }
  }
  return nodes;
}

/** Widget helper. Does not invent a name when the dump omits it. */
export function osfUser(payload: unknown): OsfUser | null {
  return readUser(asRecord(payload)?.user);
}

/**
 * Widget helper.
 * Undefined when the dump omits nodes. An empty list is present.
 */
export function osfNodes(payload: unknown): readonly OsfNode[] | undefined {
  const record = asRecord(payload);
  if (record == null || !("nodes" in record)) {
    return undefined;
  }
  if (!Array.isArray(record.nodes)) {
    return undefined;
  }
  const rows: OsfNode[] = [];
  for (const item of record.nodes) {
    const node = readNode(item);
    if (node != null) {
      rows.push(node);
    }
  }
  return rows;
}
