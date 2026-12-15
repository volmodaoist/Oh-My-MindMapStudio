import test from "node:test";
import assert from "node:assert/strict";
import { findSubpathNode } from "@/src/view/canvas";
import { parseMarkdown } from "@/src/domain/markdown";
test("章节跳转不把同名列表引用节点作为标题目标", () => {
  const doc = parseMarkdown("# Root\n\n## Left\n- [[Test#Right|Right]]\n\n## Right\n");
  assert.equal(findSubpathNode(doc.root, "#Right"), doc.root.children[1]);
});
