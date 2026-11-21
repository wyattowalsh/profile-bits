import { Mono } from "./Mono.js";

export const HASH_KEEP = 7;

export type HashTextProps = {
  readonly value: string;
  readonly length?: number;
};

export function shortenHash(value: string, length = HASH_KEEP): string {
  const keep =
    Number.isFinite(length) && length >= 1 ? Math.floor(length) : HASH_KEEP;
  if (value.length <= keep) {
    return value;
  }
  return `${value.slice(0, keep)}\u2026`;
}

export function HashText({ value, length = HASH_KEEP }: HashTextProps) {
  return <Mono>{shortenHash(value, length)}</Mono>;
}
