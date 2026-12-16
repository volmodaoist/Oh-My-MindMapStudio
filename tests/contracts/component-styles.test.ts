import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// 保持构建脚本的模块 URL，避免打包后把测试文件当成样式装配的命令行入口。
const stylesScript = pathToFileURL(resolve("scripts/build-styles.mjs"));
const { composeStyles, COMPONENT_BEGIN, COMPONENT_END } = await import(stylesScript.href);

test("组件 CSS 装配保持第三方与根样式原文，重复构建不会叠加规则", () => {
  const before = "/* table source */\n.a { color:red; }\n";
  const after = "\n/* root footer */\n";
  const base = before + COMPONENT_BEGIN + "\nold\n" + COMPONENT_END + after;
  const next = composeStyles(base, [
    ".annotation { text-align:left; }\n",
    ".palette { color:blue; }\n",
  ]);
  assert(next.startsWith(before));
  assert(next.endsWith(after));
  assert(!next.includes("\nold\n"));
  assert.equal(
    composeStyles(next, [".annotation { text-align:left; }\n", ".palette { color:blue; }\n"]),
    next,
  );
  assert.throws(() => composeStyles(".a {}", []));
});

test("发布 styles.css 包含组件源样式，无需安装额外 CSS 文件", () => {
  const styles = readFileSync("styles.css", "utf8");
  for (const source of [
    "src/view/components/node-editor/annotation.css",
    "src/view/components/formatting/text-style.css",
  ]) {
    assert(styles.includes(readFileSync(source, "utf8").trimEnd()), `未装配 ${source}`);
  }
});
