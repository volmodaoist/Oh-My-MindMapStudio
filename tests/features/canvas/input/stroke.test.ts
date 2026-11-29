import test from "node:test";
import assert from "node:assert/strict";
import { strokeAction, StrokeAction } from "@/src/features/canvas/input/stroke";
test("Cmd/Ctrl 右键为删除，普通右键为折叠", () => {
  assert.equal(strokeAction({ metaKey: false, ctrlKey: false }), StrokeAction.Fold);
  assert.equal(strokeAction({ metaKey: true, ctrlKey: false }), StrokeAction.Delete);
  assert.equal(strokeAction({ metaKey: false, ctrlKey: true }), StrokeAction.Delete);
});

test("操作枚举保留光效 CSS 使用的字符串值", () => {
  assert.equal(StrokeAction.Fold, "fold");
  assert.equal(StrokeAction.Delete, "delete");
});
