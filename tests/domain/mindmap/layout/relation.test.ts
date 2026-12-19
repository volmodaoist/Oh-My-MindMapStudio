import { RelationLine } from "@/src/domain/document/model";
import assert from "node:assert/strict";
import test from "node:test";
import { parseMarkdown, serializeMarkdown } from "@/src/domain/markdown";
import type { MindNode } from "@/src/domain/mindmap/nodes";

const parse = (t: string) => parseMarkdown(t, {});

test("关联线：id 和 rel 读出来，写回一字不差", () => {
  const src =
    "# T\n\n## 甲 %%color:#8edbf7;rel:r1 | 依赖 | bend=40,-60;rel:r2%%\n\n## 乙 %%id:r1%%\n\n- 丙 %%id:r2;rel:r1%%\n";
  const doc = parse(src);
  const [a, b] = doc.root.children;
  assert.equal(a.color, "#8edbf7");
  assert.deepEqual(a.rels, [
    { to: "r1", label: "依赖", c: { x: 40, y: -60 } },
    { to: "r2", label: "" },
  ]);
  assert.equal(b.anchor, "r1");
  const c = b.children[0];
  assert.equal(c.text, "丙");
  assert.equal(c.anchor, "r2");
  assert.deepEqual(c.rels, [{ to: "r1", label: "" }]);
  assert.equal(serializeMarkdown(doc), src);
});

test("关联线更新保留引号、百分号、标签和小数坐标", async () => {
  const { documentFromCanvas } = await import("@/src/domain/markdown/projection");
  const { parseDocument, serializeDocument } = await import("@/src/domain/markdown");
  const { documentRoots } = await import("@/src/domain/document");
  const doc = parse("# T\n\n- 甲\n- 乙\n");
  const [a, b] = doc.root.children;
  b.anchor = "r1";
  a.rels = [
    {
      to: "r1",
      label: '他说"好"，100%%，a|b,color:red',
      c: { x: 12.4, y: -3.6 },
      color: "#aabbcc",
      shape: RelationLine.Curve,
    },
  ];
  const parsed = parseDocument(serializeDocument(documentFromCanvas(doc)));
  assert.deepEqual(documentRoots(parsed)[0].children[0].data.attrs.rel, [
    {
      target: "r1",
      label: '他说"好"，100%%，a|b,color:red',
      bend: { x: 12.4, y: -3.6 },
      color: "#aabbcc",
      line: "curve",
    },
  ]);
});

test("未知或非法关联指令不产生关系，源码继续保留", () => {
  const raw = "# R\n\n- 甲 %%c=1,2%%\n- 乙 %%id:bad.id%%\n";
  const doc = parse(raw);
  assert.equal(doc.root.children[0].rels, undefined);
  assert.equal(doc.root.children[1].anchor, undefined);
  assert.equal(serializeMarkdown(doc), raw);
});

test("关联线几何：两端落在节点外面，文字在弧顶，c 就是弧顶相对中点的偏移", async () => {
  const { relGeometry } = await import("@/src/domain/mindmap/layout");
  const a = { x: 0, y: 0, w: 100, h: 40 };
  const b = { x: 300, y: 0, w: 100, h: 40 };
  const g = relGeometry(a, b);
  // 默认朝上鼓
  assert.ok(g.top.y < 20, JSON.stringify(g.top));
  assert.equal(g.top.x, 200);
  const [sx, sy] = g.d.slice(1).split(" ")[0].split(",").map(Number);
  assert.ok(sx <= 0 || sx >= 100 || sy <= 0 || sy >= 40, g.d);
  // 拖过的 c 原样用
  const h = relGeometry(a, b, { x: 10, y: 80 });
  assert.deepEqual(h.top, { x: 210, y: 100 });
  assert.deepEqual(h.c, { x: 10, y: 80 });
});

// #28：两个控制点
import { relGeometry } from "@/src/domain/mindmap/layout";

test("两个控制点：c1= c2= 读出来，写回一字不差；旧的 c= 照旧", () => {
  const src =
    "# T\n\n- 甲 %%rel:r1 | 依赖 | geo=auto,0,auto,0,40,-60,-30,-50;rel:r2 | bend=10,20%%\n- 乙 %%id:r1%%\n- 丙 %%id:r2%%\n";
  const doc = parse(src);
  assert.deepEqual(
    doc.root.children[0].rels?.map(({ geo: _geo, ...rest }) => rest),
    [
      { to: "r1", label: "依赖", c1: { x: 40, y: -60 }, c2: { x: -30, y: -50 } },
      { to: "r2", label: "", c: { x: 10, y: 20 } },
    ],
  );
  assert.equal(serializeMarkdown(doc), src);
});

test("拖过手柄（有 c1、c2）就不再写旧的 c=", () => {
  const doc = parse("# T\n\n- 甲 %%rel:r1 | bend=10,20%%\n- 乙 %%id:r1%%\n");
  const rel = doc.root.children[0].rels![0];
  rel.c1 = { x: 1, y: 2 };
  rel.c2 = { x: 3, y: 4 };
  rel.c = undefined;
  assert.equal(
    serializeMarkdown(doc),
    "# T\n\n- 甲 %%rel:r1 | geo=auto,0,auto,0,1,2,3,4%%\n- 乙 %%id:r1%%\n",
  );
});

test("只有一个 c1 没有 c2：按旧样子画、不写（半截的不认）", () => {
  const doc = parse("# T\n\n- 甲 %%rel:r1%%\n- 乙 %%id:r1%%\n");
  assert.equal(serializeMarkdown(doc), "# T\n\n- 甲 %%rel:r1%%\n- 乙 %%id:r1%%\n");
});

test("两个控制点的线：三次曲线，控制点跟着各自节点；文字在中间，箭头沿终点切线", () => {
  const a = { x: 0, y: 0, w: 100, h: 40 };
  const b = { x: 300, y: 0, w: 100, h: 40 };
  const g = relGeometry(a, b, undefined, { c1: { x: 0, y: -100 }, c2: { x: 0, y: -100 } });
  assert.match(g.d, /^M50,-\d+(\.\d+)? C50,-80 350,-80 /);
  assert.deepEqual(g.h1, { x: 50, y: -80 });
  assert.deepEqual(g.h2, { x: 350, y: -80 });
  // 终点从节点顶边上方出来，箭头朝下
  assert.equal(g.e.x, 350);
  assert.ok(g.e.y < 0);
  assert.ok(g.top.y < -40 && Math.abs(g.top.x - 200) < 1);
  // 节点挪了，控制点跟着挪
  const g2 = relGeometry(a, { ...b, y: 200 }, undefined, {
    c1: { x: 0, y: -100 },
    c2: { x: 0, y: -100 },
  });
  assert.deepEqual(g2.h2, { x: 350, y: 120 });
});

test("一个控制点的线也给出画同一条线的两个手柄位置（拖手柄从这里接着拖）", () => {
  const a = { x: 0, y: 0, w: 100, h: 40 };
  const b = { x: 300, y: 0, w: 100, h: 40 };
  const q = relGeometry(a, b, { x: 0, y: -60 });
  // 二次升三次：手柄在起点、终点到二次控制点的 2/3 处，它们的 t=0.5 点就是弧顶
  const mid = {
    x: (q.s.x + 3 * q.h1.x + 3 * q.h2.x + q.e.x) / 8,
    y: (q.s.y + 3 * q.h1.y + 3 * q.h2.y + q.e.y) / 8,
  };
  assert.ok(
    Math.abs(mid.x - q.top.x) < 0.01 && Math.abs(mid.y - q.top.y) < 0.01,
    JSON.stringify([mid, q.top]),
  );
});

test("线形（#53）：line= 跟在 rel 后面，读出来、写回一字不差；没有 rel 的 line= 不认", () => {
  const src =
    "# T\n\n- 甲 %%rel:r1 | 依赖 | line=straight;rel:r2 | geo=auto,0,auto,0,40,-60,-40,-60 | line=elbow%%\n- 乙 %%id:r1%%\n- 丙 %%id:r2%%\n";
  const doc = parse(src);
  const a = doc.root.children[0];
  assert.equal(a.rels?.[0].shape, "straight");
  assert.equal(a.rels?.[1].shape, "elbow");
  assert.equal(serializeMarkdown(doc), src);
  const bad = parse("# T\n\n- 甲 %%line=straight%%\n");
  assert.equal(bad.root.children[0].documentData?.source.raw, "甲 %%line=straight%%");
  const odd = parse("# T\n\n- 甲 %%rel=r1 line=wavy%%\n- 乙 %%id:r1%%\n");
  assert.equal(odd.root.children[0].rels?.[0].shape, undefined);
});

test("直线：两头在节点外、朝着对方，文字在中点，箭头沿线", async () => {
  const { relGeometry } = await import("@/src/domain/mindmap/layout");
  const a = { x: 0, y: 0, w: 100, h: 40 };
  const b = { x: 300, y: 0, w: 100, h: 40 };
  const g = relGeometry(a, b, undefined, undefined, RelationLine.Straight);
  assert.ok(g.s.x > 100 && g.s.x < 110 && g.s.y === 20, JSON.stringify(g.s));
  assert.ok(g.e.x < 300 && g.e.x > 290 && g.e.y === 20, JSON.stringify(g.e));
  assert.match(g.d, /^M[\d.]+,20 L[\d.]+,20$/);
  assert.equal(g.top.y, 20);
  assert.equal(Math.round(g.top.x), Math.round((g.s.x + g.e.x) / 2));
  // 有弯曲（c、c1/c2）也照样画直线
  assert.equal(
    relGeometry(
      a,
      b,
      { x: 0, y: -80 },
      { c1: { x: 50, y: -60 }, c2: { x: -50, y: -60 } },
      RelationLine.Straight,
    ).d,
    g.d,
  );
});

test("直角折线：左右分开时横—竖—横，上下分开时竖—横—竖，文字在中间那段", async () => {
  const { relGeometry } = await import("@/src/domain/mindmap/layout");
  const a = { x: 0, y: 0, w: 100, h: 40 };
  const g = relGeometry(
    a,
    { x: 300, y: 200, w: 100, h: 40 },
    undefined,
    undefined,
    RelationLine.Elbow,
  );
  assert.match(g.d, /^M[\d.]+,20 H[\d.]+ V220 H[\d.]+$/);
  assert.equal(g.top.y, 120);
  // 上下分开、左右叠着：竖着走
  const v = relGeometry(
    a,
    { x: 20, y: 300, w: 100, h: 40 },
    undefined,
    undefined,
    RelationLine.Elbow,
  );
  assert.match(v.d, /^M50,[\d.]+ V[\d.]+ H70 V[\d.]+$/);
  assert.equal(v.top.x, 60);
  // 往左上：从左边出发
  const back = relGeometry(
    { x: 400, y: 200, w: 100, h: 40 },
    a,
    undefined,
    undefined,
    RelationLine.Elbow,
  );
  assert.ok(back.s.x < 400 && back.e.x > 100, back.d);
});

test("关联线跨子树、跨 H1 中心树：两端解析、写回并排在同一张布局里", async () => {
  const { documentToCanvas, documentFromCanvas } = await import("@/src/domain/markdown/projection");
  const { parseDocument, serializeDocument } = await import("@/src/domain/markdown");
  const { layoutMap, DEFAULT_LAYOUT, relGeometry } = await import("@/src/domain/mindmap/layout");
  const { LayoutKind, sceneRoots, walkMap } = await import("@/src/domain/mindmap/nodes");
  const src =
    '# 甲\n\n## 分支一\n\n- 起点 %%rel:r1 | "跨树"%%\n\n## 分支二\n\n- 同树另一端 %%id:r2%%\n\n# 乙\n\n## 分支三\n\n- 跨树终点 %%id:r1%%\n';
  const parsed = parseDocument(src);
  assert.equal(serializeDocument(parsed), src);
  const canvas = documentToCanvas(parsed, true);
  assert.equal(sceneRoots(canvas).length, 2);
  const nodes: MindNode[] = [];
  walkMap(canvas.root, (node) => nodes.push(node));
  const start = nodes.find((node) => node.text.startsWith("起点"));
  const sameTree = nodes.find((node) => node.anchor === "r2");
  const crossTree = nodes.find((node) => node.anchor === "r1");
  assert.ok(start && sameTree && crossTree);
  assert.deepEqual(
    start.rels?.map(({ to, label }) => ({ to, label })),
    [{ to: "r1", label: "跨树" }],
  );
  assert.equal(serializeDocument(documentFromCanvas(canvas)), src);
  const result = layoutMap(canvas.root, () => ({ w: 100, h: 40 }), {
    ...DEFAULT_LAYOUT,
    structure: LayoutKind.Mindmap,
  });
  const from = result.placed.get(start.id);
  const to = result.placed.get(crossTree.id);
  assert.ok(from && to);
  assert.match(relGeometry(from, to).d, /^M/);
});
