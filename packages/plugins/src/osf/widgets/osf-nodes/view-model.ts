import { osfNodes } from "../../../../../integrations/src/osf/payload.ts";

export const NO_NODES = "No nodes data";

const LIMIT = 4;

export type OsfNodeItem = {
  readonly title: string;
  readonly meta?: string;
};

export type OsfNodesViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; items: readonly OsfNodeItem[] };

export function osfNodesViewModel(payload: unknown): OsfNodesViewModel {
  const nodes = osfNodes(payload);
  if (nodes === undefined || nodes.length < 1) {
    return { empty: true, title: NO_NODES };
  }
  return {
    empty: false,
    title: "",
    items: nodes.slice(0, LIMIT).map((node) => {
      const item: OsfNodeItem = { title: node.title };
      if (node.category !== undefined) {
        item.meta = node.category;
      }
      return item;
    }),
  };
}
