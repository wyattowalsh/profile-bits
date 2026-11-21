/**
 * DBLP author search and publication search payloads.
 * Widgets select the author and publications. No HTTP.
 */

export type DblpAuthor = {
  name: string;
  url?: string;
};

export type DblpPub = {
  title: string;
  year?: string;
  venue?: string;
};

export type DblpDump = {
  author: DblpAuthor;
  publications?: readonly DblpPub[];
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

function hitList(raw: unknown): unknown[] | null {
  const hits = asRecord(asRecord(asRecord(raw)?.result)?.hits);
  if (hits == null) {
    return null;
  }
  const hit = hits.hit;
  if (hit == null) {
    return [];
  }
  return Array.isArray(hit) ? hit : [hit];
}

function readAuthor(raw: unknown): DblpAuthor | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const name = clean(typeof record.name === "string" ? record.name : undefined);
  if (name === undefined) {
    return null;
  }
  const author: DblpAuthor = { name };
  const url = clean(typeof record.url === "string" ? record.url : undefined);
  if (url !== undefined) {
    author.url = url;
  }
  return author;
}

function readPub(raw: unknown): DblpPub | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const title = clean(
    typeof record.title === "string" ? record.title : undefined,
  );
  if (title === undefined) {
    return null;
  }
  const pub: DblpPub = { title };
  const year = clean(typeof record.year === "string" ? record.year : undefined);
  if (year !== undefined) {
    pub.year = year;
  }
  const venue = clean(
    typeof record.venue === "string" ? record.venue : undefined,
  );
  if (venue !== undefined) {
    pub.venue = venue;
  }
  return pub;
}

function authorFromHit(hit: unknown): DblpAuthor | null {
  const info = asRecord(asRecord(hit)?.info);
  const direct = readAuthor(info);
  if (direct != null) {
    return direct;
  }
  const name = clean(
    typeof info?.author === "string" ? info.author : undefined,
  );
  if (name === undefined) {
    return null;
  }
  const author: DblpAuthor = { name };
  const url = clean(typeof info?.url === "string" ? info.url : undefined);
  if (url !== undefined) {
    author.url = url;
  }
  return author;
}

function pubFromHit(hit: unknown): DblpPub | null {
  const info = asRecord(asRecord(hit)?.info) ?? asRecord(hit);
  return readPub(info);
}

/** Author search. Null is an empty identity. */
export function parseDblpAuthor(raw: unknown): DblpAuthor | null {
  const hits = hitList(raw);
  if (hits == null) {
    const direct = readAuthor(raw);
    return direct;
  }
  for (const hit of hits) {
    const author = authorFromHit(hit);
    if (author != null) {
      return author;
    }
  }
  return null;
}

/**
 * Publication search.
 * Null is a failed envelope. An empty hit list is an author with no pubs.
 */
export function parseDblpPubs(raw: unknown): DblpPub[] | null {
  const hits = hitList(raw);
  if (hits == null) {
    return null;
  }
  const pubs: DblpPub[] = [];
  for (const hit of hits) {
    const pub = pubFromHit(hit);
    if (pub != null) {
      pubs.push(pub);
    }
  }
  return pubs;
}

/** Widget helper. Does not invent a URL when the dump omits it. */
export function dblpAuthor(payload: unknown): DblpAuthor | null {
  return readAuthor(asRecord(payload)?.author);
}

/**
 * Widget helper.
 * Undefined when the dump omits publications. An empty list is present.
 */
export function dblpPublications(
  payload: unknown,
): readonly DblpPub[] | undefined {
  const record = asRecord(payload);
  if (record == null || !("publications" in record)) {
    return undefined;
  }
  if (!Array.isArray(record.publications)) {
    return undefined;
  }
  const rows: DblpPub[] = [];
  for (const item of record.publications) {
    const pub = readPub(item);
    if (pub != null) {
      rows.push(pub);
    }
  }
  return rows;
}
