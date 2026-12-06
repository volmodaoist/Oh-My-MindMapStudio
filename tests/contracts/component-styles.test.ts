import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// @ts-expect-error 构建脚本是 JS，直接验证发布样式装配过程。
import { composeStyles, COMPONENT_BEGIN, COMPONENT_END } from "@/scripts/build-styles.mjs";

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
