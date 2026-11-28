import test from "node:test";
import assert from "node:assert/strict";
import {
  crossesRect,
  StrokeHits,
  strokeAction,
  StrokeAction,
  strokeFoldTarget,
} from "@/src/features/canvas/stroke";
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

test("普通分支折叠自身，叶子折叠父节点，不折叠虚拟森林或已折叠分支", async () => {
  const { createNode } = await import("@/src/engine/nodes");
  const root = createNode({ parent: null });
  const branch = createNode({ parent: root });
  const leaf = createNode({ parent: branch });
  root.children.push(branch);
  branch.children.push(leaf);
  assert.equal(strokeFoldTarget(branch), branch);
  assert.equal(strokeFoldTarget(leaf), branch);
  branch.folded = true;
  assert.equal(strokeFoldTarget(branch), null);
  assert.equal(strokeFoldTarget(leaf), null);
  assert.equal(strokeFoldTarget(createNode({ parent: null })), null);
  const forest = createNode({ parent: null, virtual: true });
  const emptyTree = createNode({ parent: forest });
  forest.children.push(emptyTree);
  assert.equal(strokeFoldTarget(emptyTree), null);
});

test("多个叶子的矩形分别检测，父节点只计一次，删除仍命中叶子自身", () => {
  const targets = [
    { id: "leaf-a", targetId: "parent", x: 10, y: 10, w: 20, h: 20 },
    { id: "leaf-b", targetId: "parent", x: 60, y: 10, w: 20, h: 20 },
  ];
  const fold = new StrokeHits(targets);
  assert.deepEqual(fold.add({ x: 55, y: 20 }, { x: 90, y: 20 }), ["parent"]);
  assert.deepEqual(fold.add({ x: 0, y: 20 }, { x: 100, y: 20 }), []);
  const deletion = new StrokeHits(targets.map(({ targetId: _, ...target }) => target));
  assert.deepEqual(deletion.add({ x: 0, y: 20 }, { x: 100, y: 20 }), ["leaf-a", "leaf-b"]);
});
