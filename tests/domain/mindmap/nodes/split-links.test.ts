import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown, serializeMarkdown } from "@/src/domain/markdown";
import { splitDocumentLinks, splitNodeLinks, sceneRoots } from "@/src/domain/mindmap/nodes";
test("全图拆分保留多树和原属性，一次操作后再次执行为空操作", () => {
  const doc = parseMarkdown("# 学习 [[React]] %%id:a;side:left;fold:1%%\n\n# 另一棵树\n");
  assert.equal(splitDocumentLinks(doc), 1);
  const root = sceneRoots(doc)[0];
  assert.equal(root.text, "学习React");
  assert.equal(root.children[0].text, "[[React]]");
  assert.equal(root.anchor, "a");
  assert(root.folded);
  assert.equal(sceneRoots(parseMarkdown(serializeMarkdown(doc))).length, 2);
  assert.equal(splitDocumentLinks(doc), 0);
});
test("单节点提交只拆被编辑的节点，兄弟与另一棵树的原文不变", () => {
  const doc = parseMarkdown(
    "# Root\n\n## 学习 [[A]] %%id:one;color:#aabbcc%%\n\n## 比较 [[B]]\n\n# Other [[C]]\n",
  );
  const roots = sceneRoots(doc);
  const node = roots[0].children[0];
  assert(splitNodeLinks(node, doc));
  assert.equal(node.anchor, "one");
  assert.equal(node.color, "#aabbcc");
  assert.equal(node.children[0].text, "[[A]]");
  assert.equal(roots[0].children[1].text, "比较 [[B]]");
  assert.equal(roots[1].text, "Other [[C]]");
  assert.equal(splitNodeLinks(node, doc), false);
});
