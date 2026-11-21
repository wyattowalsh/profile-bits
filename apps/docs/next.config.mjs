import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));

/** TypeScript ESM `.js` specifiers → `.ts` / `.tsx` / `.js` (NodeNext convention). */
const extensionAlias = {
  ".js": [".ts", ".tsx", ".js"],
  ".jsx": [".tsx", ".jsx"],
};

const workspaceLoader = fileURLToPath(
  new URL("./next-workspace-loader.cjs", import.meta.url),
);
const tsEsmLoaderRule = {
  condition: {
    path: /(?:^|\/)packages\/(?:core|integrations|bits|plugins|renderer|themes)\//,
  },
  loaders: [{ loader: workspaceLoader, options: { stripEsmExtensions: true } }],
};

// Takumi runs offscreen JSX on Node. Its hook dispatcher and the card Theme
// need the same standard React instance, outside Next's react-server condition.
const nodeReact = createRequire(import.meta.url).resolve("react");
const themeDir = path.join(repoRoot, "packages/bits/src");
const helpersDir = path.dirname(
  createRequire(path.join(repoRoot, "packages/renderer/package.json")).resolve(
    "@takumi-rs/helpers/jsx",
  ),
);
const themePath = /(?:^|\/)packages\/bits\/src\/Theme\.tsx$/;
const helpersPath = /\/@takumi-rs\/helpers\/dist\/jsx\.mjs$/;

function cardReactLoader(from) {
  return {
    loader: workspaceLoader,
    options: {
      nodeReact: `./${path.relative(from, nodeReact).split(path.sep).join("/")}`,
    },
  };
}

/** Harmless existing module; core's CLI barrel imports Node builtins. */
const browserEmpty = "next/dist/build/polyfills/object-assign.js";

/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  agentRules: false,
  // The preview route runs in Node, where Takumi locates its native and WASM files.
  serverExternalPackages: ["@takumi-rs/core", "@takumi-rs/wasm"],
  transpilePackages: [
    "@profile-bits/bits",
    "@profile-bits/core",
    "@profile-bits/integrations",
    "@profile-bits/plugins",
    "@profile-bits/renderer",
    "@profile-bits/themes",
  ],
  experimental: {
    extensionAlias,
  },
  webpack(config) {
    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      ...extensionAlias,
    };
    config.module.rules.push(
      { test: themePath, enforce: "pre", use: cardReactLoader(themeDir) },
      { test: helpersPath, enforce: "pre", use: cardReactLoader(helpersDir) },
    );
    return config;
  },
  turbopack: {
    root: repoRoot,
    resolveAlias: {
      "node:fs/promises": { browser: browserEmpty },
      "node:fs": { browser: browserEmpty },
      fs: { browser: browserEmpty },
      "node:path": { browser: browserEmpty },
      "node:url": { browser: browserEmpty },
    },
    rules: {
      "*.ts": tsEsmLoaderRule,
      "*.tsx": [
        tsEsmLoaderRule,
        {
          condition: { path: themePath },
          loaders: [cardReactLoader(themeDir)],
        },
      ],
      "jsx.mjs": {
        condition: { path: helpersPath },
        loaders: [cardReactLoader(helpersDir)],
      },
    },
  },
  // Node runtime required for ImageResponse (Wave 3 preview). Do not set output: "export".
};

export default nextConfig;
