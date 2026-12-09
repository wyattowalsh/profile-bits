import type { Node, ReactElementLike } from "@takumi-rs/helpers";
import {
  type FromJsxResult,
  fromJsx as takumiFromJsx,
} from "@takumi-rs/helpers/jsx";
import type { ReactElement } from "react";
import { assertTakumiTree } from "./assert-tree.js";
import { withTakumi } from "./takumi-wrap.js";

export type { FromJsxResult };

/** Convert JSX to a Takumi node plus extracted stylesheets. Server-hook semantics; no DOM. */
export async function fromJsxResult(
  element: ReactElementLike | ReactElement,
): Promise<FromJsxResult> {
  return withTakumi(async () => {
    const result = await takumiFromJsx(element as ReactElementLike);
    assertTakumiTree(result.node);
    return result;
  });
}

/** Convert a React element / JSX tree to a Takumi node. Server-hook semantics; no DOM. */
export async function fromJsx(
  element: ReactElementLike | ReactElement,
): Promise<Node> {
  const { node } = await fromJsxResult(element);
  return node;
}
