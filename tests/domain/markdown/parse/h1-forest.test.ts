import test from "node:test";
import assert from "node:assert/strict";
import { documentRoots } from "@/src/domain/document";
import { documentFromCanvas, documentToCanvas } from "@/src/domain/markdown/projection";
import { parseDocument, serializeDocument } from "@/src/domain/markdown";

test("每个 H1 是真实根，双链原文、显示文本和属性同次解析", () => {
  const doc = parseDocument(
    "# 学习 [[React笔记|React]] %%id:r1;side:left;fold:1%%\n\n## Hooks\n\n# Vue %%pos:700,150%%\n\n- 组件\n",
  );
  const roots = documentRoots(doc);
  assert.deepEqual(
    roots.map((n) => n.data.text),
    ["学习 React", "Vue"],
  );
  assert.equal(roots[0].data.source.raw, "学习 [[React笔记|React]] %%id:r1;side:left;fold:1%%");
  assert.deepEqual(roots[0].data.attrs, { id: "r1", side: "left", fold: true });
  assert.deepEqual(roots[1].data.attrs.pos, { x: 700, y: 150 });
  assert.equal(roots[0].children[0].data.text, "Hooks");
  assert.equal(roots[1].children[0].data.text, "组件");
});

test("无 H1 保持正文，代码、公式和注释中的伪标题不会创建树", () => {
  const src =
    "## 原有子标题\n- 项目\n\n````tab\n# 代码主题\n```sh\n# shell\n```\n````\n\n$$\n# math\n$$\n\n%%\n# hidden\n%%\n";
  const doc = parseDocument(src);
  assert.deepEqual(documentRoots(doc), []);
  assert.equal(serializeDocument(doc), src);
});

test("未编辑的单树和多树逐字往返，包括 CRLF、空白和无末尾换行", () => {
  for (const src of [
    "# A  \n\n\n## B  \n",
    "引言\r\n\r\n# A\r\n## B\r\n\r\n# C\r\n",
    "---\nMindmap: Mindmap\n---\n\n# A %%side:auto;fold:0%%\n\n# B",
  ]) {
    assert.equal(serializeDocument(parseDocument(src)), src);
  }
});

test("编辑一棵树不会重命名或吞掉另一棵树及未知指令", () => {
  const src = "引言\n\n# A %%id:a;future:keep%%\n\n## 子节点\n\n# B\n\n- 原内容\n";
  const canvas = documentToCanvas(parseDocument(src), true);
  canvas.root.children[0].text = "A / : ?";
  canvas.root.children[0].folded = true;
  const next = serializeDocument(documentFromCanvas(canvas));
  const roots = documentRoots(parseDocument(next));
  assert.equal(roots[0].data.text, "A / : ?");
  assert.equal(roots[0].data.attrs.fold, true);
  assert.match(next, /future:keep(?:;|%%)/);
  assert.match(next, /# B\n\n- 原内容\n$/);
});

test("前置非 H1 标题保留在原文块内，不进入中心层级", () => {
  const src = "## 引言\n- 说明\n\n# A\n\n## 内容\n";
  const doc = parseDocument(src);
  assert.equal(documentRoots(doc).length, 1);
  assert.equal(documentRoots(doc)[0].data.text, "A");
  assert.equal(serializeDocument(doc), src);
});

test("直接更新显示文本时刷新原文基线，属性编辑保留 Markdown 格式", () => {
  const doc = parseDocument("# 学习 [[React笔记|React]] %%id:r1%%\n");
  const root = documentRoots(doc)[0];
  root.data.attrs.fold = true;
  assert.match(serializeDocument(doc), /学习 \[\[React笔记\|React\]\]/);
  root.data.text = "学习 Vue";
  const saved = parseDocument(serializeDocument(doc));
  assert.equal(documentRoots(saved)[0].data.text, "学习 Vue");
  assert.equal(documentRoots(saved)[0].data.source.derivedText, "学习 Vue");
  assert.equal(documentRoots(saved)[0].data.attrs.id, "r1");
});
