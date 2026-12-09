import type { Root } from "fumadocs-core/page-tree";

/** Navigation for the docs pages under app/docs. */
export const docsTree: Root = {
  name: "Docs",
  children: [
    {
      type: "page",
      name: "GitHub pack",
      url: "/docs",
    },
  ],
};
