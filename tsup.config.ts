import { defineConfig } from "tsup";

const shareCorePlugin = {
  name: "share-core-index",
  setup(build: {
    initialOptions: { format?: string };
    onResolve: (
      options: { filter: RegExp },
      callback: () => { path: string; external: boolean },
    ) => void;
  }) {
    const target =
      build.initialOptions.format === "cjs" ? "./index.cjs" : "./index.js";
    build.onResolve({ filter: /^\.\.\/(controller|title)(\.js)?$/ }, () => ({
      path: target,
      external: true,
    }));
  },
};

export default defineConfig([
  {
    entry: {
      index: "src/index.ts",
    },
    format: ["esm", "cjs"],
    dts: true,
    clean: true,
    sourcemap: true,
    target: "es2022",
  },
  {
    entry: {
      react: "src/react/use-tab-alert.ts",
    },
    format: ["esm", "cjs"],
    dts: true,
    clean: false,
    sourcemap: true,
    external: ["react"],
    esbuildPlugins: [shareCorePlugin],
    target: "es2022",
    banner: {
      js: '"use client";',
    },
  },
]);
