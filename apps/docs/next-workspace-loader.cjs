"use strict";

module.exports = function nextWorkspaceLoader(source) {
  const { nodeReact, stripEsmExtensions } = this.getOptions();
  if (stripEsmExtensions) {
    source = source.replaceAll(
      /(\b(?:from|import)\s*(?:\(\s*)?["'](?:\.\.?\/)[^"']+?)\.js(["'])/g,
      "$1$2",
    );
  }
  if (nodeReact) {
    source = source.replaceAll(
      /(\bfrom\s*|\bimport\s*\(\s*)(["'\x60])react\2/g,
      `$1${JSON.stringify(nodeReact)}`,
    );
  }
  return source;
};
