import esbuild from "esbuild";
import { readFile } from "node:fs/promises";
import { builtinModules } from "node:module";
import { dirname } from "node:path";
import { buildStyles, styleFiles } from "./scripts/build/build-styles.mjs";
import { buildApiTypes } from "./scripts/build/build-api-types.mjs";

const production = process.argv.includes("production");
const license = await readFile(new URL("./LICENSE", import.meta.url), "utf8");

const context = await esbuild.context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  banner: { js: "/*!\n" + license.trimEnd() + "\n*/" },
  // CodeMirror 用 Obsidian 自带的那份（插件运行时由 Obsidian 提供，版本和它的编辑器一致）
  external: [
    "obsidian",
    "electron",
    "@codemirror/*",
    "@lezer/*",
    ...builtinModules,
    ...builtinModules.map((m) => `node:${m}`),
  ],
  format: "cjs",
  target: "es2020",
  platform: "browser",
  logLevel: "info",
  sourcemap: production ? false : "inline",
  treeShaking: true,
  outfile: "dist/main.js",
  // 示例笔记和命名色色板作为文本进入 JS，样式由 buildStyles 单独装配。
  loader: { ".md": "text", ".css": "text" },
  plugins: [
    {
      name: "runtime-assets",
      setup(build) {
        if (!production) {
          // CSS is assembled separately to preserve rule order and vendored formatting.
          build.onLoad({ filter: /[/\\]src[/\\]main\.ts$/ }, async ({ path }) => ({
            contents: await readFile(path, "utf8"),
            loader: "ts",
            resolveDir: dirname(path),
            watchFiles: styleFiles,
          }));
        }
        build.onEnd(async (result) => {
          if (!result.errors.length) {
            await buildStyles();
            buildApiTypes();
          }
        });
      },
    },
  ],
});

if (production) {
  try {
    await context.rebuild();
  } finally {
    await context.dispose();
  }
} else {
  await context.watch();
}
