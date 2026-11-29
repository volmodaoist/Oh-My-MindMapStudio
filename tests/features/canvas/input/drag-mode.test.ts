import test from "node:test";
import assert from "node:assert/strict";
import { selectionDrag } from "@/src/features/canvas/input/drag-mode";
const mouse = { button: 0, pointerType: "mouse", shiftKey: false, metaKey: false, ctrlKey: false };

test("默认平移时 Cmd/Ctrl 拖拽框选，默认框选时修饰键拖拽平移", () => {
  assert.equal(selectionDrag(mouse, false), false);
  assert.equal(selectionDrag({ ...mouse, metaKey: true }, false), true);
  assert.equal(selectionDrag({ ...mouse, ctrlKey: true }, false), true);
  assert.equal(selectionDrag(mouse, true), true);
  assert.equal(selectionDrag({ ...mouse, metaKey: true }, true), false);
  assert.equal(selectionDrag({ ...mouse, ctrlKey: true }, true), false);
});
test("Shift 始终框选，触摸和非左键不进入鼠标框选", () => {
  for (const mode of [false, true]) {
    assert.equal(selectionDrag({ ...mouse, shiftKey: true, metaKey: true }, mode), true);
    for (const pointerType of ["touch", "pen"]) {
      assert.equal(selectionDrag({ ...mouse, pointerType, shiftKey: true }, mode), false);
    }
    for (const button of [1, 2]) {
      assert.equal(selectionDrag({ ...mouse, button, metaKey: true }, mode), false);
    }
  }
});
