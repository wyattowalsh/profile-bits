import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/bin.ts"],
  format: ["esm"],
  platform: "node",
  sourcemap: true,
  dts: false,
  fixedExtension: false,
  deps: {
    neverBundle: [
      /^@profile-bits\/(?!themes(?:\/|$))/,
      /^@optique\//,
      "@clack/prompts",
      "zod",
    ],
    // The bundled parser reads themes through core's schemas.
    alwaysBundle: ["@profile-bits/themes"],
  },
  // The installed workspace Action is imported lazily from TypeScript source.
  banner: ({ fileName }) =>
    fileName === "bin.js"
      ? [
          'import { fileURLToPath as runtimeConfigPath } from "node:url";',
          'import { register as registerWorkspaceSource } from "tsx/esm/api";',
          'registerWorkspaceSource({ tsconfig: runtimeConfigPath(new URL("../tsconfig.runtime.json", import.meta.url)) });',
        ].join("\n")
      : undefined,
});
