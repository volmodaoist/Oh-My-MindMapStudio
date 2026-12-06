/** 展开压行语句和控制流；格式修复只使用语法规则，不运行宿主 API 修复。 */
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import * as prettier from "prettier";
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";

import {
  SHARED,
  SHARED_SOURCES,
  portableTableSource,
  tableTarget,
  CSS_BEGIN,
  CSS_END,
  withTableCss,
} from "./sync-table.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const formatter = new ESLint({
  overrideConfigFile: true,
  allowInlineConfig: false,
  fix: true,
  overrideConfig: [
    {
      files: ["**/*.{ts,tsx,mts,cts,js,mjs,cjs}"],
      languageOptions: { parser: tseslint.parser },
      rules: {
        curly: ["error", "all"],
        "one-var": ["error", "never"],
      },
    },
  ],
});

/** ESLint 补括号并拆声明，Prettier 再统一语句换行；枚举和注释不会自动生成。 */
export async function formatCode(source, filePath) {
  const absolute = resolve(root, filePath);
  const info = await prettier.getFileInfo(absolute);
  if (!info.inferredParser) {
    throw new Error(`没有对应的格式解析器：${filePath}`);
  }
  const config = await prettier.resolveConfig(absolute);
  let expanded = await prettier.format(source, { ...config, filepath: absolute });
  if (/\.[cm]?[jt]sx?$/.test(filePath)) {
    const [result] = await formatter.lintText(expanded, { filePath: absolute });
    if (result.errorCount) {
      throw new Error(
        `${filePath}: ${result.messages.map((message) => message.message).join("\n")}`,
      );
    }
    expanded = result.output ?? expanded;
  }
  const formatted = await prettier.format(expanded, { ...config, filepath: absolute });
  if (filePath.endsWith(".css")) {
    const begin = source.indexOf(CSS_BEGIN);
    const end = source.indexOf(CSS_END);
    if (begin >= 0 && end > begin) {
      return withTableCss(formatted, source.slice(begin, end + CSS_END.length));
    }
  }
  return formatted;
}

/** 默认覆盖仓库中的第一方 TS/JS、CSS 和 JSON 配置；不会扫描依赖或录屏资产。 */
async function main() {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const requested = args.filter((arg) => arg !== "--check" && arg !== "--");
  const inventory = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\0")
    .filter((file) => existsSync(resolve(root, file)));
  const files = [...new Set(requested.length ? requested : inventory)].filter(
    (file) =>
      /\.(?:[cm]?[jt]sx?|json|css)$/.test(file) &&
      !/^(?:vendor|assets|src\/domain\/table\/core|src\/view\/table)\//.test(file),
  );
  let changed = 0;
  for (const file of files) {
    const path = resolve(root, file);
    const source = await readFile(path, "utf8");
    const formatted = await formatCode(source, file);
    if (source === formatted) {
      continue;
    }
    changed++;
    if (check) {
      console.error(`需要整理：${file}`);
    } else {
      await writeFile(path, formatted);
    }
  }
  // 共享代码由第一方源文件派生；只更新本仓副本，不写入外部表格仓库。
  for (const name of SHARED) {
    const sourceFile = SHARED_SOURCES[name];
    if (requested.length && !files.includes(sourceFile)) {
      continue;
    }
    const target = tableTarget("core", name);
    const expected = portableTableSource(
      "core",
      name,
      await readFile(resolve(root, sourceFile), "utf8"),
    );
    if ((await readFile(resolve(root, target), "utf8")) === expected) {
      continue;
    }
    changed++;
    if (check) {
      console.error(`需要同步共享副本：${target}`);
    } else {
      await writeFile(resolve(root, target), expected);
    }
  }
  console.log(
    `${check ? "检查" : "整理"} ${files.length} 个文件，${changed} 个${check ? "需要修改" : "已更新"}。`,
  );
  if (!check) {
    // 行数和文件清单会随自动整理变化，在进入构建和测试前同步索引。
    execFileSync(process.execPath, [resolve(root, "scripts/reindex.mjs")], {
      cwd: root,
      stdio: "inherit",
    });
  }
  if (check && changed) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await main();
}
