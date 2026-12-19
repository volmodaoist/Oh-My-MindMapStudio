/** 用 esbuild 把 TS 测试打成临时 mjs 再交给 node --test 执行，避免额外的 ts 运行时依赖。 */
import esbuild from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "mindmap-tests-"));
const filters = process.argv.slice(2);
const tests = readdirSync("tests", { recursive: true }).filter(
  (f) =>
    f.endsWith(".test.ts") &&
    (!filters.length || filters.some((filter) => `tests/${f}`.includes(filter))),
);
if (!tests.length) {
  throw new Error("No matching test files");
}

await esbuild.build({
  entryPoints: tests.map((f) => path.join("tests", f)),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  loader: { ".css": "text" },
  external: ["obsidian"],
  outdir: dir,
  outExtension: { ".js": ".mjs" },
  logLevel: "warning",
});

const files = readdirSync(dir, { recursive: true })
  .filter((f) => f.endsWith(".mjs"))
  .map((f) => path.join(dir, f));
execFileSync(process.execPath, ["--test", ...files], { stdio: "inherit", env: process.env });
