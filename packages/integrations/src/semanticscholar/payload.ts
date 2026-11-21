/**
 * Semantic Scholar author payload.
 * Widgets select the author and papers. No HTTP.
 */

export type S2Author = {
  authorId: string;
  name?: string;
  affiliations?: readonly string[];
  paperCount?: number;
  citationCount?: number;
  hIndex?: number;
};

export type S2Paper = {
  title: string;
  year?: number;
  citationCount?: number;
};

export type S2Dump = {
  author: S2Author;
  papers?: readonly S2Paper[];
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

function finiteNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

function readPaper(raw: unknown): S2Paper | null {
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
  const paper: S2Paper = { title };
  const year = finiteNumber(record.year);
  if (year !== undefined) {
    paper.year = year;
  }
  const citationCount = finiteNumber(record.citationCount);
  if (citationCount !== undefined) {
    paper.citationCount = citationCount;
  }
  return paper;
}

function readAuthor(raw: unknown): S2Author | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const authorId = clean(
    typeof record.authorId === "string" ? record.authorId : undefined,
  );
  if (authorId === undefined) {
    return null;
  }
  const author: S2Author = { authorId };
  const name = clean(typeof record.name === "string" ? record.name : undefined);
  if (name !== undefined) {
    author.name = name;
  }
  if (Array.isArray(record.affiliations)) {
    const affiliations = record.affiliations
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    if (affiliations.length > 0) {
      author.affiliations = affiliations;
    }
  }
  const paperCount = finiteNumber(record.paperCount);
  if (paperCount !== undefined) {
    author.paperCount = paperCount;
  }
  const citationCount = finiteNumber(record.citationCount);
  if (citationCount !== undefined) {
    author.citationCount = citationCount;
  }
  const hIndex = finiteNumber(record.hIndex);
  if (hIndex !== undefined) {
    author.hIndex = hIndex;
  }
  return author;
}

/** Author resource. Null is an empty identity. */
export function parseS2Author(raw: unknown): S2Dump | null {
  const author = readAuthor(raw);
  if (author == null) {
    return null;
  }
  const dump: S2Dump = { author };
  const root = asRecord(raw);
  if (root == null || !("papers" in root) || root.papers == null) {
    return dump;
  }
  if (!Array.isArray(root.papers)) {
    return dump;
  }
  const papers: S2Paper[] = [];
  for (const item of root.papers) {
    const paper = readPaper(item);
    if (paper != null) {
      papers.push(paper);
    }
  }
  dump.papers = papers;
  return dump;
}

/** Widget helper. Does not invent counts the dump omits. */
export function s2Author(payload: unknown): S2Author | null {
  return readAuthor(asRecord(payload)?.author);
}

/**
 * Widget helper.
 * Undefined when the dump omits papers. An empty list is present.
 */
export function s2Papers(payload: unknown): readonly S2Paper[] | undefined {
  const record = asRecord(payload);
  if (record == null || !("papers" in record)) {
    return undefined;
  }
  if (!Array.isArray(record.papers)) {
    return undefined;
  }
  const rows: S2Paper[] = [];
  for (const item of record.papers) {
    const paper = readPaper(item);
    if (paper != null) {
      rows.push(paper);
    }
  }
  return rows;
}

/**
 * Citation figure for the papers widget.
 * Prefers the author citationCount. Does not invent 0.
 */
export function s2CitationDelta(payload: unknown): number | undefined {
  const author = s2Author(payload);
  if (author?.citationCount !== undefined) {
    return author.citationCount;
  }
  const papers = s2Papers(payload);
  if (papers === undefined) {
    return undefined;
  }
  for (const paper of papers) {
    if (paper.citationCount !== undefined) {
      return paper.citationCount;
    }
  }
  return undefined;
}
