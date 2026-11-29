import test from "node:test";
import assert from "node:assert/strict";
import { StrokeAction, StrokeGesture, type StrokeFeedback } from "@/src/features/canvas/input";

function feedback() {
  const events: string[] = [];
  const port: StrokeFeedback = {
    createTrail: (action) => {
      events.push(`begin:${action}`);
      return {
        add: () => events.push("sample"),
        destroy: (fade) => events.push(`destroy:${fade}`),
      };
    },
    preview: (id, action, active) => events.push(`${id}:${action}:${active}`),
  };
  return { gesture: new StrokeGesture(port), events };
}

const targets = [{ id: "leaf", targetId: "parent", x: 10, y: 10, w: 20, h: 20 }];

test("右键轨迹固定操作与目标，重复划过只预览一次，松手清理反馈", () => {
  const { gesture, events } = feedback();
  gesture.begin(StrokeAction.Fold, targets, { x: 0, y: 20 });
  gesture.update({ x: 40, y: 20 });
  gesture.update({ x: 0, y: 20 });
  assert(gesture.active);
  const result = gesture.end(true)!;
  assert.equal(result.action, StrokeAction.Fold);
  assert.deepEqual([...result.ids], ["parent"]);
  assert.deepEqual(result.cuts.get("parent"), { from: { x: 0, y: 20 }, to: { x: 40, y: 20 } });
  assert.equal(events.filter((event) => event === "parent:fold:true").length, 1);
  assert(events.includes("parent:fold:false"));
  assert(events.includes("destroy:true"));
  assert(!gesture.active);
  assert.equal(gesture.end(true), null);
});

test("取消或重新开始轨迹释放旧预览，新轨迹不沿用旧命中", () => {
  const { gesture, events } = feedback();
  gesture.begin(StrokeAction.Fold, targets, { x: 0, y: 20 });
  gesture.update({ x: 40, y: 20 });
  gesture.begin(StrokeAction.Delete, [], { x: 0, y: 0 });
  assert(events.includes("parent:fold:false"));
  assert(events.includes("destroy:false"));
  const result = gesture.end(false)!;
  assert.equal(result.action, StrokeAction.Delete);
  assert.equal(result.ids.size, 0);
  assert.equal(result.cuts.size, 0);
  assert(!gesture.active);
  const before = events.length;
  gesture.update({ x: 40, y: 20 });
  assert.equal(events.length, before);
});
