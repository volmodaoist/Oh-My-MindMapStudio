import esbuild from "esbuild";
import { readFile } from "node:fs/promises";
import { builtinModules } from "node:module";
import { buildStyles } from "./scripts/build-styles.mjs";
import { buildApiTypes } from "./scripts/build-api-types.mjs";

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
  // 「打开使用指南」命令带的示例笔记（src/guide.ts）
  loader: { ".md": "text" },
  plugins: [
    {
      name: "runtime-assets",
      setup(build) {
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
  await context.rebuild();
  await context.dispose();
} else {
  await context.watch();
}
