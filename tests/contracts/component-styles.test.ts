import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { NODE_COLORS, persistentColor } from "@/src/domain/content";
import { COLOR_NAMES } from "@/src/domain/markdown";

// Keep the original module URL when the test runner bundles this file.
const { renderStyles, styleSources } = (await import(
  pathToFileURL(resolve("scripts/build/build-styles.mjs")).href
)) as {
  renderStyles: () => Promise<string>;
  styleSources: string[];
};

test("样式入口恰好登记每个 CSS 源文件一次", () => {
  const sources = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".css"))
    .map((file) => "src/" + file.replace(/\\/g, "/"));
  assert.deepEqual([...styleSources].sort(), sources.sort());
});

test("内置命名色从共享 CSS 取亮色写回，暗色只参与显示", async () => {
  const css = await renderStyles();
  const declarations = [...css.matchAll(/^\s*(--mm-c-[a-z]+):\s*(#[\da-f]{6});/gim)];
  assert.deepEqual(Object.keys(NODE_COLORS).sort(), [...COLOR_NAMES].sort());
  for (const name of COLOR_NAMES) {
    const values = declarations.filter(([, property]) => property === `--mm-c-${name}`);
    assert.equal(values.length, 2, `${name} 只应定义亮色、暗色各一次`);
    assert.equal(persistentColor(name), values[0][2].toLowerCase());
  }
  assert.equal(persistentColor("#abc"), "#aabbcc");
  assert.equal(persistentColor("#aabbcc"), "#aabbcc");
});

test("发布 CSS 按清单保留规则顺序和同步样式，Obsidian 只加载这一份", async () => {
  const css = await renderStyles();
  let next = 0;
  for (const file of styleSources) {
    const rules = readFileSync(file, "utf8").trimEnd();
    const start = css.indexOf(rules, next);
    assert(start >= next, `${file} 缺失或不在清单的位置`);
    next = start + rules.length;
  }
  assert.match(css, /--gg-mm-styles-loaded: 1;/);
  assert.doesNotMatch(css, /^\s*@import\b/m);
});
