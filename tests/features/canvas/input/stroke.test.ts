import test from "node:test";
import assert from "node:assert/strict";
import {
  crossesRect,
  StrokeHits,
  strokeAction,
  StrokeAction,
  toggleStrokeFolds,
  strokeFoldTarget,
} from "@/src/features/canvas/input/stroke";
const rect = { id: "a", x: 10, y: 10, w: 20, h: 20 };
test("轨迹跨过矩形、擦边和原地命中，斜线包围盒不能误判", () => {
  assert.equal(crossesRect({ x: 0, y: 20 }, { x: 100, y: 20 }, rect), true);
  assert.equal(crossesRect({ x: 0, y: 10 }, { x: 100, y: 10 }, rect), true);
  assert.equal(crossesRect({ x: 15, y: 15 }, { x: 15, y: 15 }, rect), true);
  assert.equal(crossesRect({ x: 0, y: 0 }, { x: 100, y: 5 }, rect), false);
  assert.equal(crossesRect({ x: 0, y: 25 }, { x: 25, y: 50 }, rect), false);
});
test("网格跨越多个格子命中全部节点，重复划过只记录一次", () => {
  const tracker = new StrokeHits([
    rect,
    { id: "b", x: 400, y: 10, w: 40, h: 40 },
    { id: "c", x: 180, y: 60, w: 40, h: 40 },
  ]);
  assert.deepEqual(tracker.add({ x: -30, y: 20 }, { x: 500, y: 20 }), ["a", "b"]);
  assert.deepEqual(tracker.add({ x: 500, y: 20 }, { x: -30, y: 20 }), []);
  assert.deepEqual([...tracker.ids], ["a", "b"]);
});
test("Cmd/Ctrl 右键为删除，普通右键为折叠", () => {
  assert.equal(strokeAction({ metaKey: false, ctrlKey: false }), StrokeAction.Fold);
  assert.equal(strokeAction({ metaKey: true, ctrlKey: false }), StrokeAction.Delete);
  assert.equal(strokeAction({ metaKey: false, ctrlKey: true }), StrokeAction.Delete);
});

test("操作枚举保留光效 CSS 使用的字符串值", () => {
  assert.equal(StrokeAction.Fold, "fold");
  assert.equal(StrokeAction.Delete, "delete");
});

test("命中展开节点折叠全部后代，包含已折叠分支与隐藏节点", async () => {
  const { createNode } = await import("@/src/engine/nodes");
  const root = createNode({ parent: null });
  const branch = createNode({ parent: root, folded: true });
  const leaf = createNode({ parent: branch });
  const hidden = createNode({ parent: root, hidden: true });
  root.children.push(branch);
  root.hiddenFirst = [hidden];
  branch.children.push(leaf);
  toggleStrokeFolds([root]);
  for (const node of [root, branch, leaf, hidden]) {
    assert.equal(node.folded, true);
  }
});

test("命中折叠目标只打开自身，重复目标只取反一次，保留后代状态", async () => {
  const { createNode } = await import("@/src/engine/nodes");
  const root = createNode({ parent: null, folded: true });
  const leaf = createNode({ parent: root, folded: true });
  root.children.push(leaf);
  toggleStrokeFolds([root, root]);
  assert.equal(root.folded, false);
  assert.equal(leaf.folded, true);
});

test("父子同笔命中时整树折叠优先，结果与命中顺序无关", async () => {
  const { createNode } = await import("@/src/engine/nodes");
  for (const reverse of [false, true]) {
    const parent = createNode({ parent: null });
    const child = createNode({ parent, folded: true });
    const sibling = createNode({ parent: null, folded: true });
    parent.children.push(child);
    toggleStrokeFolds(reverse ? [child, parent, sibling] : [parent, child, sibling]);
    assert.equal(parent.folded, true);
    assert.equal(child.folded, true);
    assert.equal(sibling.folded, false);
  }
});

test("虚拟容器不可命中，深树折叠不依赖递归调用栈", async () => {
  const { createNode } = await import("@/src/engine/nodes");
  const forest = createNode({ parent: null, virtual: true });
  const root = createNode({ parent: forest });
  forest.children.push(root);
  toggleStrokeFolds([forest]);
  assert.equal(forest.folded, false);
  assert.equal(root.folded, false);
  let last = root;
  for (let i = 0; i < 5000; i++) {
    const next = createNode({ parent: last });
    last.children.push(next);
    last = next;
  }
  toggleStrokeFolds([root]);
  assert.equal(last.folded, true);
});

test("叶子折叠直接父节点；折叠分支、隐藏子节点和虚拟根正确区分", async () => {
  const { createNode } = await import("@/src/engine/nodes");
  const forest = createNode({ parent: null, virtual: true });
  const root = createNode({ parent: forest });
  const branch = createNode({ parent: root, folded: true });
  const leaf = createNode({ parent: branch, folded: true });
  root.children.push(branch);
  branch.children.push(leaf);
  assert.equal(strokeFoldTarget(leaf), branch);
  assert.equal(strokeFoldTarget(branch), branch);
  assert.equal(strokeFoldTarget(forest), null);
  assert.equal(strokeFoldTarget(createNode({ parent: forest })), null);
  assert.equal(strokeFoldTarget(createNode({ parent: null })), null);
  const hiddenBranch = createNode({ parent: root });
  hiddenBranch.hiddenFirst = [createNode({ parent: hiddenBranch, hidden: true })];
  assert.equal(strokeFoldTarget(hiddenBranch), hiddenBranch);
});

test("兄弟叶子与父节点命中去重，删除仍命中叶子自身", () => {
  const targets = [
    { id: "a", targetId: "parent", x: 10, y: 10, w: 20, h: 20 },
    { id: "b", targetId: "parent", x: 60, y: 10, w: 20, h: 20 },
    { id: "parent", x: 100, y: 10, w: 20, h: 20 },
  ];
  const fold = new StrokeHits(targets);
  assert.deepEqual(fold.add({ x: 0, y: 20 }, { x: 90, y: 20 }), ["parent"]);
  assert.deepEqual(fold.add({ x: 0, y: 20 }, { x: 150, y: 20 }), []);
  const deletion = new StrokeHits(targets.map(({ targetId: _, ...target }) => target));
  assert.deepEqual(deletion.add({ x: 0, y: 20 }, { x: 90, y: 20 }), ["a", "b"]);
});
