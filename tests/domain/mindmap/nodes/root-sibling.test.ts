import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown, serializeMarkdown } from "@/src/domain/markdown";
import { addTree } from "@/src/domain/mindmap/nodes";

// H1 同级仍是独立树；画布容器不带文件名。
const opts = {};

test("加在后面：原来的一级标题和新的一级标题并列，子树不动", () => {
  const doc = parseMarkdown("# 甲\n\n## 甲1\n\n- 甲1a\n", opts);
  const n = addTree(doc)!;
  n.text = "乙";
  assert.equal(doc.rootFromHeading, false);
  assert.equal(doc.root.text, "");
  assert.deepEqual(
    doc.root.children.map((c) => c.text),
    ["甲", "乙"],
  );
  const out = serializeMarkdown(doc);
  assert.equal(out, "# 甲\n\n## 甲1\n\n- 甲1a\n\n# 乙\n");
  const again = parseMarkdown(out, opts);
  assert.equal(again.rootFromHeading, false);
  assert.equal(again.root.text, "");
  assert.deepEqual(
    again.root.children.map((c) => c.text),
    ["甲", "乙"],
  );
  assert.deepEqual(
    again.root.children[0].children.map((c) => c.text),
    ["甲1"],
  );
});

test("加在前面（Shift+Enter）", () => {
  const doc = parseMarkdown("# 甲\n\n## 甲1\n", opts);
  addTree(doc, "", doc.root, false)!.text = "乙";
  assert.equal(serializeMarkdown(doc), "# 乙\n\n# 甲\n\n## 甲1\n");
});

test("深度跟着加一", () => {
  const doc = parseMarkdown("# 甲\n\n## 甲1\n\n- 甲1a\n", opts);
  addTree(doc);
  const a = doc.root.children[0];
  assert.equal(a.depth, 1);
  assert.equal(a.children[0].depth, 2);
  assert.equal(a.children[0].children[0].depth, 3);
});

test("frontmatter、备注保留", () => {
  const src = "---\nmindmap: true\n---\n\n# 甲\n\n甲的备注\n\n## 甲1\n";
  const doc = parseMarkdown(src, opts);
  addTree(doc)!.text = "乙";
  assert.equal(
    serializeMarkdown(doc),
    "---\nmindmap: true\n---\n\n# 甲\n\n甲的备注\n\n## 甲1\n\n# 乙\n",
  );
});

test("独立 H1 有自由主题时也能添加同级，不改变原子树", () => {
  const doc = parseMarkdown("# 甲\n\n## 浮 %%pos:100,50%%\n");
  assert.ok(addTree(doc));
  assert.equal(doc.root.text, "");
  assert.deepEqual(doc.root.children[0].children[0].float, { x: 100, y: 50 });
});
