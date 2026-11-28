import test from "node:test";
import assert from "node:assert/strict";
import { crossesRect, StrokeHits, strokeAction, StrokeAction } from "@/src/features/canvas/stroke";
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
