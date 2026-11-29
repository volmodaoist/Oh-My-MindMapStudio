import { NodeKind } from "@/src/domain/document";
import { BranchSide } from "@/src/domain/document/model";
import { DocumentBlockKind } from "@/src/domain/document/model";
import test from "node:test";
import assert from "node:assert/strict";
import {
  documentRoots,
  isNodeTextEdited,
  nodeMarkdown,
  type MarkdownNodeData,
} from "@/src/domain/document";

test("原文与显示基线分开，隐藏指令不进入编辑正文", () => {
  const data: MarkdownNodeData = {
    uid: "n1",
    text: "学习 React",
    attrs: { side: BranchSide.Left, fold: true },
    source: {
      raw: "学习 [[React笔记|React]] %%side:left;fold:1%%",
      derivedText: "学习 React",
      inlineDirective: " %%side:left;fold:1%%",
      kind: NodeKind.Heading,
      level: 1,
      bullet: "",
    },
  };
  assert.equal(nodeMarkdown(data.source), "学习 [[React笔记|React]]");
  assert.equal(isNodeTextEdited(data), false);
  data.text = "学习 Hooks";
  assert.equal(isNodeTextEdited(data), true);
  assert(data.source.raw.includes("[[React笔记|React]]"));
});

test("文档根从有序块提取，不把前置正文当成中心", () => {
  const root = {
    data: {
      uid: "r",
      text: "A",
      source: { raw: "A", derivedText: "A", kind: NodeKind.Heading, level: 1, bullet: "" },
      attrs: {},
    },
    children: [],
  };
  assert.deepEqual(
    documentRoots({
      source: { frontmatter: null, gap: "", body: "" },
      blocks: [
        { kind: DocumentBlockKind.Raw, raw: "引言" },
        { kind: DocumentBlockKind.Tree, root },
      ],
      style: {
        indent: "  ",
        bullet: "-",
        blankBeforeList: false,
        blankBeforeHeading: true,
        maxHeadingLevel: 6,
      },
    }),
    [root],
  );
});
