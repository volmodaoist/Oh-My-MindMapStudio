import { NodeKind } from "@/src/domain/document/model";
import { BranchSide } from "@/src/domain/document/model";
import { DocumentBlockKind } from "@/src/domain/document/model";
import test from "node:test";
import assert from "node:assert/strict";
import { createNode } from "@/src/domain/mindmap/nodes";
import {
  attributesFromCanvas,
  documentFromCanvas,
  nodeFromCanvas,
  nodeToCanvas,
} from "@/src/domain/markdown/projection";

test("画布原文投影为 text/source/attrs，显示文本不会覆盖双链", () => {
  const node = createNode({
    parent: null,
    text: "学习 [[React笔记|React]]",
    kind: NodeKind.Heading,
    level: 1,
    side: BranchSide.Left,
    folded: true,
    anchor: "a1b2c3",
  });
  const snapshot = nodeFromCanvas(node);
  assert.equal(snapshot.data.text, "学习 React");
  assert.equal(snapshot.data.source.derivedText, "学习 React");
  assert(snapshot.data.source.raw.includes("[[React笔记|React]]"));
  assert.deepEqual(snapshot.data.attrs, { id: "a1b2c3", side: "left", fold: true });
  const restored = nodeToCanvas(snapshot);
  assert.equal(restored.text, node.text);
  assert.equal(restored.folded, true);
  assert.equal(restored.side, "left");
  assert.deepEqual(nodeFromCanvas(restored), snapshot);
  assert(!JSON.stringify(snapshot).includes('"parent"'));
});
test("删除投影属性不会让加载基线中的旧值复活", () => {
  const node = nodeToCanvas(
    nodeFromCanvas(
      createNode({ parent: null, side: BranchSide.Right, color: "red", folded: true }),
    ),
  );
  node.side = undefined;
  node.color = undefined;
  node.folded = false;
  assert.deepEqual(attributesFromCanvas(node), {});
  assert(!nodeFromCanvas(node).data.source.raw.includes("fold:"));
});
test("文件名合成根不进入持久文档，H1 保存为有序独立树", () => {
  const root = createNode({ parent: null, text: "文件名", kind: NodeKind.Heading, level: 0 });
  root.children = ["A", "B"].map((text) =>
    createNode({ parent: root, text, kind: NodeKind.Heading, level: 1 }),
  );
  const doc = documentFromCanvas({
    root,
    rootFromHeading: false,
    frontmatter: "",
    preamble: "",
    source: { frontmatter: null, gap: "", body: "# A\n# B\n" },
    style: {
      indent: "  ",
      bullet: "-",
      blankBeforeList: false,
      blankBeforeHeading: true,
      maxHeadingLevel: 6,
    },
  });
  assert.deepEqual(
    doc.blocks.map((block) =>
      block.kind === DocumentBlockKind.Tree ? block.root.data.text : block.raw,
    ),
    ["A", "B"],
  );
  assert(!JSON.stringify(doc).includes("文件名"));
});

test("正文与批注独立投影，清除任一内容不会清除另一项", () => {
  const node = createNode({
    parent: null,
    text: "Topic",
    kind: NodeKind.Heading,
    level: 1,
    body: "```tikz\nsource\n```",
    annotation: "**Review** this topic",
  });
  const data = nodeFromCanvas(node);
  assert.equal(data.data.source.body, node.body);
  assert.equal(data.data.attrs.note, node.annotation);
  const restored = nodeToCanvas(data);
  restored.body = "";
  const withoutBody = nodeFromCanvas(restored);
  assert.equal(withoutBody.data.source.body, undefined);
  assert.equal(withoutBody.data.attrs.note, node.annotation);
  const other = nodeToCanvas(data);
  other.annotation = undefined;
  const withoutAnnotation = nodeFromCanvas(other);
  assert.equal(withoutAnnotation.data.attrs.note, undefined);
  assert.equal(withoutAnnotation.data.source.body, node.body);
  assert(!withoutAnnotation.data.source.raw.includes("note:"));
});
