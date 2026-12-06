import test from "node:test";
import assert from "node:assert/strict";
import { toggleSubtreeFolds, foldTarget } from "@/src/domain/mindmap/nodes";
test("命中展开节点折叠全部后代，包含已折叠分支与隐藏节点", async () => {
  const { createNode } = await import("@/src/domain/mindmap/nodes");
  const root = createNode({ parent: null });
  const branch = createNode({ parent: root, folded: true });
  const leaf = createNode({ parent: branch });
  const hidden = createNode({ parent: root, hidden: true });
  root.children.push(branch);
  root.hiddenFirst = [hidden];
  branch.children.push(leaf);
  toggleSubtreeFolds([root]);
  for (const node of [root, branch, leaf, hidden]) {
    assert.equal(node.folded, true);
  }
});

test("命中折叠目标只打开自身，重复目标只取反一次，保留后代状态", async () => {
  const { createNode } = await import("@/src/domain/mindmap/nodes");
  const root = createNode({ parent: null, folded: true });
  const leaf = createNode({ parent: root, folded: true });
  root.children.push(leaf);
  toggleSubtreeFolds([root, root]);
  assert.equal(root.folded, false);
  assert.equal(leaf.folded, true);
});

test("父子同笔命中时整树折叠优先，结果与命中顺序无关", async () => {
  const { createNode } = await import("@/src/domain/mindmap/nodes");
  for (const reverse of [false, true]) {
    const parent = createNode({ parent: null });
    const child = createNode({ parent, folded: true });
    const sibling = createNode({ parent: null, folded: true });
    parent.children.push(child);
    toggleSubtreeFolds(reverse ? [child, parent, sibling] : [parent, child, sibling]);
    assert.equal(parent.folded, true);
    assert.equal(child.folded, true);
    assert.equal(sibling.folded, false);
  }
});

test("虚拟容器不可命中，深树折叠不依赖递归调用栈", async () => {
  const { createNode } = await import("@/src/domain/mindmap/nodes");
  const forest = createNode({ parent: null, virtual: true });
  const root = createNode({ parent: forest });
  forest.children.push(root);
  toggleSubtreeFolds([forest]);
  assert.equal(forest.folded, false);
  assert.equal(root.folded, false);
  let last = root;
  for (let i = 0; i < 5000; i++) {
    const next = createNode({ parent: last });
    last.children.push(next);
    last = next;
  }
  toggleSubtreeFolds([root]);
  assert.equal(last.folded, true);
});

test("叶子折叠直接父节点；折叠分支、隐藏子节点和虚拟根正确区分", async () => {
  const { createNode } = await import("@/src/domain/mindmap/nodes");
  const forest = createNode({ parent: null, virtual: true });
  const root = createNode({ parent: forest });
  const branch = createNode({ parent: root, folded: true });
  const leaf = createNode({ parent: branch, folded: true });
  root.children.push(branch);
  branch.children.push(leaf);
  assert.equal(foldTarget(leaf), branch);
  assert.equal(foldTarget(branch), branch);
  assert.equal(foldTarget(forest), null);
  assert.equal(foldTarget(createNode({ parent: forest })), null);
  assert.equal(foldTarget(createNode({ parent: null })), null);
  const hiddenBranch = createNode({ parent: root });
  hiddenBranch.hiddenFirst = [createNode({ parent: hiddenBranch, hidden: true })];
  assert.equal(foldTarget(hiddenBranch), hiddenBranch);
});
