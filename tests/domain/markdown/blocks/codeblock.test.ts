import { test } from "node:test";
import assert from "node:assert/strict";
import { findMindmapBlocks, locateBlock, replaceBlock } from "@/src/domain/markdown/blocks";

const host = `# 笔记

段落。

\`\`\`mindmap
# 根
## A
\`\`\`

中间文字

~~~mindmap
# 另一个
~~~

\`\`\`js
// 不是脑图
\`\`\`
`;

test("列出所有 mindmap 代码块（反引号与波浪号围栏）", () => {
  const blocks = findMindmapBlocks(host);
  assert.deepEqual(
    blocks.map((b) => [b.lineStart, b.lineEnd, b.inner]),
    [
      [4, 7, "# 根\n## A"],
      [11, 13, "# 另一个"],
    ],
  );
});

test("行号命中且内容一致时直接用；行号漂移时按内容找唯一块", () => {
  assert.deepEqual(locateBlock(host, { lineStart: 4, lineEnd: 7 }, "# 根\n## A\n"), {
    lineStart: 4,
    lineEnd: 7,
  });
  // 上文多了两行，行号过期
  const shifted = "新增\n行\n" + host;
  assert.deepEqual(locateBlock(shifted, { lineStart: 4, lineEnd: 7 }, "# 根\n## A"), {
    lineStart: 6,
    lineEnd: 9,
  });
  // 两个内容相同的块无法区分 → null
  const dup = host + "\n```mindmap\n# 根\n## A\n```\n";
  assert.equal(locateBlock(dup, null, "# 根\n## A"), null);
  // 但行号命中其中一个时可以
  assert.deepEqual(locateBlock(dup, { lineStart: 4, lineEnd: 7 }, "# 根\n## A"), {
    lineStart: 4,
    lineEnd: 7,
  });
  assert.equal(locateBlock(host, null, "不存在的内容"), null);
});

test("替换块内容，围栏和其余文本原样保留", () => {
  const next = replaceBlock(host, { lineStart: 4, lineEnd: 7 }, "# 根\n## A\n## B\n");
  assert.ok(next.includes("```mindmap\n# 根\n## A\n## B\n```\n\n中间文字"), next);
  assert.equal(findMindmapBlocks(next).length, 2);
  const emptied = replaceBlock(host, { lineStart: 11, lineEnd: 13 }, "");
  assert.ok(emptied.includes("~~~mindmap\n~~~"), emptied);
});

test("过期内容不能凭相同行号覆盖；其他代码围栏中的示例不是独立导图", () => {
  assert.equal(locateBlock(host, { lineStart: 4, lineEnd: 7 }, "# 旧内容"), null);
  const quoted = "````markdown\n```mindmap\n# 示例\n```\n````\n";
  assert.deepEqual(findMindmapBlocks(quoted), []);
});

test("写入内层同长围栏时加长外层，之后仍能定位和回写", () => {
  const source = "```mindmap\n# A\n```\n";
  const next = replaceBlock(source, { lineStart: 0, lineEnd: 2 }, "# A\n\n```js\nx\n```");
  assert.equal(next, "````mindmap\n# A\n\n```js\nx\n```\n````\n");
  assert.equal(findMindmapBlocks(next).length, 1);
  assert.equal(locateBlock(next, null, "# A\n\n```js\nx\n```")?.lineEnd, 6);
});

test("```gogoga-mindmap 也算脑图代码块，能定位和写回", () => {
  const text = "前文\n\n```gogoga-mindmap\n# 根\n- A\n```\n\n```mindmap-other\n# 不算\n```\n";
  const blocks = findMindmapBlocks(text);
  assert.deepEqual(
    blocks.map((b) => [b.lineStart, b.lineEnd, b.inner]),
    [[2, 5, "# 根\n- A"]],
  );
  const range = locateBlock(text, null, "# 根\n- A");
  assert.ok(range);
  assert.equal(
    replaceBlock(text, range, "# 根\n- B"),
    "前文\n\n```gogoga-mindmap\n# 根\n- B\n```\n\n```mindmap-other\n# 不算\n```\n",
  );
});

// Embedded blocks use the same H1 document contract as file views.
import { parseMarkdown, serializeMarkdown } from "@/src/domain/markdown";
import { addTree } from "@/src/domain/mindmap/nodes";

test("没有 H1 的嵌入块不合成主题，明确添加主题后原文仍保留", () => {
  const src = "- 甲\n- 乙\n";
  const doc = parseMarkdown(src);
  assert.equal(doc.root.virtual, true);
  assert.equal(doc.root.children.length, 0);
  assert.equal(serializeMarkdown(doc), src);
  addTree(doc, "我的主题");
  assert.equal(serializeMarkdown(doc), "- 甲\n- 乙\n\n# 我的主题\n");
});

test("嵌入块多个 H1 独立，不为它们补一个可见根或降低标题层级", () => {
  const src = "# 甲\n\n## 甲1\n\n# 乙\n\n- 乙1\n";
  const doc = parseMarkdown(src);
  assert.equal(doc.root.virtual, true);
  assert.equal(doc.root.text, "");
  assert.equal(serializeMarkdown(doc), src);
  assert.deepEqual(
    doc.root.children.map((n) => n.level),
    [1, 1],
  );
});

test("六级子标题不限制新增独立 H1，frontmatter 保留", () => {
  const src =
    "---\nmindmap: true\n---\n\n# 甲\n\n## 二\n\n### 三\n\n#### 四\n\n##### 五\n\n###### 六\n";
  const doc = parseMarkdown(src);
  addTree(doc, "乙");
  assert.equal(serializeMarkdown(doc), src + "\n# 乙\n");
});
