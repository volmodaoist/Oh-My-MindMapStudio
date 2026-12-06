import test from "node:test";
import assert from "node:assert/strict";
import { Direction } from "@/src/shared/input";
import { BranchSide } from "@/src/domain/document";
import {
  NodeInsertion,
  insertionForDirection,
  insertRelativeNode,
} from "@/src/domain/mindmap/nodes";
import { parseMarkdown } from "@/src/domain/markdown";
test("左侧分支反转父子方向，上下创建保持不变", () => {
  assert.equal(insertionForDirection(Direction.Left, BranchSide.Left), NodeInsertion.Child);
  assert.equal(insertionForDirection(Direction.Left, BranchSide.Right), NodeInsertion.Parent);
  assert.equal(insertionForDirection(Direction.Right, BranchSide.Left), NodeInsertion.Parent);
  assert.equal(insertionForDirection(Direction.Up, BranchSide.Left), NodeInsertion.Above);
});
test("新孩子/兄弟/父节点为空，左侧主分支的上下顺序按屏幕排列", () => {
  const doc = parseMarkdown("# Root\n\n## A\n\n## B\n");
  const a = doc.root.children[0];
  const above = insertRelativeNode(doc, a, NodeInsertion.Above, BranchSide.Left)!;
  assert.equal(doc.root.children.indexOf(above), 1);
  assert.equal(above.text, "");
  const child = insertRelativeNode(doc, a, NodeInsertion.Child, BranchSide.Left)!;
  assert.equal(child.parent, a);
  const parent = insertRelativeNode(doc, child, NodeInsertion.Parent, BranchSide.Left)!;
  assert.equal(child.parent, parent);
  assert.equal(parent.parent, a);
});
test("中心新兄弟成为独立 H1，新增孩子朝操作方向布局", () => {
  const doc = parseMarkdown("# Root\n");
  const root = doc.root;
  const child = insertRelativeNode(doc, root, NodeInsertion.Child, BranchSide.Right)!;
  assert.equal(child.side, BranchSide.Right);
  const sibling = insertRelativeNode(doc, root, NodeInsertion.Below, BranchSide.Right)!;
  assert.equal(sibling.level, 1);
  assert(doc.root.virtual);
});

test("折叠分支新增孩子只展开一层，既有子树保持折叠", () => {
  const doc = parseMarkdown(
    "# Root\n\n## Parent %%fold:1%%\n\n### Existing %%fold:1%%\n\n#### Grandchild\n",
  );
  const parent = doc.root.children[0];
  const existing = parent.children[0];
  const child = insertRelativeNode(doc, parent, NodeInsertion.Child, BranchSide.Right)!;
  assert.equal(parent.folded, false);
  assert.equal(existing.folded, true);
  assert.equal(existing.children[0].text, "Grandchild");
  assert.equal(child.folded, false);
  assert.equal(child.parent, parent);
});
