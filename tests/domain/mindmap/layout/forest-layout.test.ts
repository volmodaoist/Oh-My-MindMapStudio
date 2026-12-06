import { LayoutKind } from "@/src/domain/mindmap/nodes/layout-kind";
import test from "node:test";
import assert from "node:assert/strict";
import { parseDocument, serializeDocument } from "@/src/domain/markdown";
import { documentRoots } from "@/src/domain/document";
import {
  addTree,
  ensureForest,
  moveNode,
  removeNode,
  sceneRoots,
} from "@/src/domain/mindmap/nodes";
import { documentFromCanvas, documentToCanvas } from "@/src/domain/markdown/projection";
import { DEFAULT_LAYOUT, layoutMap } from "@/src/domain/mindmap/layout";

const scene = (text: string) => documentToCanvas(parseDocument(text), true);
const layout = (text: string) => {
  const doc = scene(text);
  return {
    doc,
    result: layoutMap(doc.root, () => ({ w: 100, h: 40 }), {
      ...DEFAULT_LAYOUT,
      structure: LayoutKind.Mindmap,
    }),
  };
};

test("H1 森林布局没有可见容器，所有主题各自是中心", () => {
  const { doc, result } = layout("# A\n\n## A1\n\n# B\n\n## B1\n");
  assert(!result.placed.has(doc.root.id));
  assert.equal(result.placed.size, 4);
  for (const root of sceneRoots(doc)) {
    assert(result.placed.has(root.id));
    assert(result.floating?.has(root));
  }
  const roots = sceneRoots(doc).map((root) => result.placed.get(root.id)!);
  assert(roots[1].y > roots[0].y + roots[0].h);
});

test("固定 pos 跨重新解析保持位置，auto 树按原文顺序确定性布局", () => {
  const src = "# A\n\n## A1\n\n# B %%pos:-700,200%%\n\n## B1\n";
  const first = layout(src);
  const second = layout(serializeDocument(documentFromCanvas(first.doc)));
  const positions = (value: ReturnType<typeof layout>) =>
    sceneRoots(value.doc).map((root) => {
      const p = value.result.placed.get(root.id)!;
      return [p.x + p.w / 2, p.y + p.h / 2];
    });
  assert.deepEqual(positions(first), [
    [0, 0],
    [-700, 200],
  ]);
  assert.deepEqual(positions(second), positions(first));
});

test("折叠 H1 仅隐藏自己的子树，展开后恢复所有节点", () => {
  const src = "# A %%fold:1%%\n\n## A1\n\n# B\n\n## B1\n";
  const { doc, result } = layout(src);
  assert.equal(result.placed.size, 3);
  sceneRoots(doc)[0].folded = false;
  const expanded = layoutMap(doc.root, () => ({ w: 100, h: 40 }), {
    ...DEFAULT_LAYOUT,
    structure: LayoutKind.Mindmap,
  });
  assert.equal(expanded.placed.size, 4);
});

test("添加和删除树只改变对应 H1，不把原文复活为合成根", () => {
  const doc = scene("引言\n\n# A\n\n## A1\n");
  const previous = sceneRoots(doc)[0];
  addTree(doc, "B", previous);
  assert.deepEqual(
    documentRoots(documentFromCanvas(doc)).map((root) => root.data.text),
    ["A", "B"],
  );
  removeNode(previous);
  assert.deepEqual(
    documentRoots(parseDocument(serializeDocument(documentFromCanvas(doc)))).map(
      (root) => root.data.text,
    ),
    ["B"],
  );
  removeNode(sceneRoots(doc)[0]);
  assert.equal(serializeDocument(documentFromCanvas(doc)), "引言\n\n");
});

test("删除唯一 H1 前的运行时容器转换不改变正文", () => {
  const src = "# A\n\n## A1\n";
  const doc = scene(src);
  ensureForest(doc);
  assert.equal(serializeDocument(documentFromCanvas(doc)), src);
});

test("只有一棵树时也应用持久 pos", () => {
  const { doc, result } = layout("# A %%pos:300,-200%%\n");
  const p = result.placed.get(sceneRoots(doc)[0].id)!;
  assert.deepEqual([p.x + p.w / 2, p.y + p.h / 2], [300, -200]);
});

test("H1 挂到另一棵树后成为子节点，脱离后恢复独立 H1 与坐标", () => {
  const doc = scene("# A\n\n## A1\n\n# B\n\n## B1\n");
  const [a, b] = sceneRoots(doc);
  assert(moveNode(b, a, a.children.length, doc.style));
  let roots = documentRoots(parseDocument(serializeDocument(documentFromCanvas(doc))));
  assert.equal(roots.length, 1);
  assert.equal(roots[0].children[1].data.text, "B");
  assert.equal(roots[0].children[1].data.source.level, 2);
  assert(moveNode(b, ensureForest(doc), doc.root.children.length, doc.style));
  b.float = { x: 700, y: -50 };
  roots = documentRoots(parseDocument(serializeDocument(documentFromCanvas(doc))));
  assert.deepEqual(
    roots.map((root) => root.data.text),
    ["A", "B"],
  );
  assert.equal(roots[1].data.source.level, 1);
  assert.deepEqual(roots[1].data.attrs.pos, { x: 700, y: -50 });
  assert.equal(roots[1].children[0].data.text, "B1");
});
