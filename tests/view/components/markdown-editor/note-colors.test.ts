import assert from "node:assert/strict";
import test from "node:test";
import { Text } from "@codemirror/state";
import { colorRanges, lineColors, sectionColors } from "@/src/view/components/markdown-editor";

const doc = (s: string) => Text.of(s.split("\n"));

test("哪几行带节点颜色：行尾指令、自定义色；普通注释和代码块里的不算", () => {
  const d = doc(
    "# 中心\n\n## 章节 %%fold:1;color:#f9a3a3%%\n\n- 甲 %%color:#8edbf7%%\n- 乙 %%color:#ff8800%%\n- 丙 %%这是注释%%\n- 丁\n\n```\n- 戊 %%color:#f9a3a3%%\n```",
  );
  const m = lineColors(d);
  assert.deepEqual(
    [...m.entries()].map(([n, c]) => [n, c.color, c.named]),
    [
      [3, "#f9a3a3", false],
      [5, "#8edbf7", false],
      [6, "#ff8800", false],
    ],
  );
});

test("实时预览里铺色的范围：不含列表符号、#、任务框、行尾标记", () => {
  const src =
    "## 章节 %%color:#f9a3a3%%\n- [ ] 任务 %%color:#a3e5a2%%\n\t1. 编号项 %%color:#f7e48e%% ^abc";
  const d = doc(src);
  assert.deepEqual(
    colorRanges(d).map((r) => src.slice(r.from, r.to)),
    ["章节", "任务", "编号项"],
  );
});

test("阅读视图：一段里第几个标题、第几个列表项带颜色", () => {
  const src =
    "# T\n\n- 甲 %%color:#f9a3a3%%\n\t- 乙\n\t- 丙 %%color:#8edbf7%%\n- 丁\n\n## 章节 %%color:#a3e5a2%%\n";
  const list = sectionColors(src, 2, 5);
  assert.deepEqual(
    [...list.items.entries()].map(([i, c]) => [i, c.color]),
    [
      [0, "#f9a3a3"],
      [2, "#8edbf7"],
    ],
  );
  const h = sectionColors(src, 7, 7);
  assert.deepEqual(
    [...h.headings.entries()].map(([i, c]) => [i, c.color]),
    [[0, "#a3e5a2"]],
  );
});

test("按文字判断脑图笔记：frontmatter 里 mindmap 不空、不是 false", async () => {
  const { textIsMindMap } = await import("@/src/view/components/markdown-editor");
  assert.equal(textIsMindMap("---\nmindmap: true\n---\n# T"), true);
  assert.equal(textIsMindMap('---\ntags: a\nmindmap: "logic"\n---\n'), true);
  assert.equal(textIsMindMap("---\nmindmap: false\n---\n"), false);
  assert.equal(textIsMindMap("# T\nmindmap: true"), false);
  assert.equal(textIsMindMap("---\ntitle: x\n---\nmindmap: true"), false);
});
