import test from "node:test";
import assert from "node:assert/strict";
import { centerTarget } from "@/src/domain/mindmap/layout";
import { parseMarkdown } from "@/src/domain/markdown";
import { sceneRoots } from "@/src/domain/mindmap/nodes";
import { layoutMap, DEFAULT_LAYOUT } from "@/src/domain/mindmap/layout";
const scene = (text: string) => {
  const doc = parseMarkdown(text, {});
  const layout = layoutMap(doc.root, () => ({ w: 100, h: 40 }), DEFAULT_LAYOUT);
  return { doc, placed: layout.placed };
};
test("单个带 pos 的 H1 按真实中心回中，不对准原点", () => {
  const { doc, placed } = scene("# Root %%pos:-378,721%%\n\n## Child\n");
  assert.deepEqual(centerTarget(doc, placed, null), { x: -378, y: 721 });
});
test("选中深层分支对准所属 H1，未选中时 H1 等权平均", () => {
  const { doc, placed } = scene(
    "# A %%pos:-300,0%%\n\n## A1\n\n# B %%pos:700,200%%\n\n## B1\n\n### B2\n",
  );
  const [, b] = sceneRoots(doc);
  assert.deepEqual(centerTarget(doc, placed, b.children[0].children[0]), { x: 700, y: 200 });
  assert.deepEqual(centerTarget(doc, placed, null), { x: 200, y: 100 });
});
test("自动布局和没有根主题的场景使用已计算的坐标", () => {
  const { doc, placed } = scene("# A\n\n# B\n");
  const rects = sceneRoots(doc).map((root) => placed.get(root.id)!);
  assert.deepEqual(centerTarget(doc, placed, null), {
    x: rects.reduce((sum, r) => sum + r.x + r.w / 2, 0) / 2,
    y: rects.reduce((sum, r) => sum + r.y + r.h / 2, 0) / 2,
  });
  assert.equal(centerTarget(doc, new Map(), null), null);
});
