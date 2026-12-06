import test from "node:test";
import assert from "node:assert/strict";
import { crossesRect, SegmentHits } from "@/src/domain/mindmap/geometry";
const rect = { id: "a", x: 10, y: 10, w: 20, h: 20 };
test("轨迹跨过矩形、擦边和原地命中，斜线包围盒不能误判", () => {
  assert.equal(crossesRect({ x: 0, y: 20 }, { x: 100, y: 20 }, rect), true);
  assert.equal(crossesRect({ x: 0, y: 10 }, { x: 100, y: 10 }, rect), true);
  assert.equal(crossesRect({ x: 15, y: 15 }, { x: 15, y: 15 }, rect), true);
  assert.equal(crossesRect({ x: 0, y: 0 }, { x: 100, y: 5 }, rect), false);
  assert.equal(crossesRect({ x: 0, y: 25 }, { x: 25, y: 50 }, rect), false);
});
test("网格跨越多个格子命中全部节点，重复划过只记录一次", () => {
  const tracker = new SegmentHits([
    rect,
    { id: "b", x: 400, y: 10, w: 40, h: 40 },
    { id: "c", x: 180, y: 60, w: 40, h: 40 },
  ]);
  assert.deepEqual(tracker.add({ x: -30, y: 20 }, { x: 500, y: 20 }), ["a", "b"]);
  assert.deepEqual(tracker.add({ x: 500, y: 20 }, { x: -30, y: 20 }), []);
  assert.deepEqual([...tracker.ids], ["a", "b"]);
});
test("兄弟叶子与父节点命中去重，删除仍命中叶子自身", () => {
  const targets = [
    { id: "a", targetId: "parent", x: 10, y: 10, w: 20, h: 20 },
    { id: "b", targetId: "parent", x: 60, y: 10, w: 20, h: 20 },
    { id: "parent", x: 100, y: 10, w: 20, h: 20 },
  ];
  const fold = new SegmentHits(targets);
  assert.deepEqual(fold.add({ x: 0, y: 20 }, { x: 90, y: 20 }), ["parent"]);
  assert.deepEqual(fold.add({ x: 0, y: 20 }, { x: 150, y: 20 }), []);
  const deletion = new SegmentHits(targets.map(({ targetId: _, ...target }) => target));
  assert.deepEqual(deletion.add({ x: 0, y: 20 }, { x: 90, y: 20 }), ["a", "b"]);
});
