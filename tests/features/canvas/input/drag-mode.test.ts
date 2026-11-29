import test from "node:test";
import assert from "node:assert/strict";
import { selectionDrag, rootDragPans } from "@/src/features/canvas/input/drag-mode";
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

test("单个根节点拖动画布，转换为虚拟容器后仍按单树处理", async () => {
  const { parseMarkdown } = await import("@/src/markdown");
  const { ensureForest } = await import("@/src/engine/nodes");
  const doc = parseMarkdown("# Root\n\n## Child\n", {});
  const root = doc.root;
  assert.equal(rootDragPans(root, doc), true);
  assert.equal(rootDragPans(root.children[0], doc), false);
  ensureForest(doc);
  assert.equal(rootDragPans(root, doc), true);
});

test("多根节点拖动各自的树，折叠或聚焦不把文档变成单树", async () => {
  const { parseMarkdown } = await import("@/src/markdown");
  const { sceneRoots } = await import("@/src/engine/nodes");
  const doc = parseMarkdown("# One\n\n## Child\n\n# Two\n", {});
  for (const root of sceneRoots(doc)) {
    root.folded = true;
    assert.equal(rootDragPans(root, doc), false);
  }
});
