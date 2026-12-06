import test from "node:test";
import assert from "node:assert/strict";
import { fencedBlocks, replaceFencedBlock } from "@/src/domain/markdown/blocks/fenced-blocks";

test("四反引号 tab 包含三反引号 shell 与标题，保持原文片段", () => {
  const source =
    "说明\n\n````tab\ntab: A\n# 内容\n```shell\necho ok\n```\n\ntab: B\n第二页\n````\n结束";
  const blocks = fencedBlocks(source);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].language, "tab");
  assert(blocks[0].source.includes("```shell\necho ok\n```"));
  assert.equal(replaceFencedBlock(source, 0, blocks[0].source, blocks[0].source), source);
  assert.equal(replaceFencedBlock(source, 0, blocks[0].source, null), "说明\n\n结束");
});
test("闭合行不能带语言或正文；新增更长内层围栏时自动加长外层", () => {
  const source = "````tab\ntab: A\n````shell\ninside\n````\n";
  assert.equal(fencedBlocks(source)[0].source, "tab: A\n````shell\ninside\n");
  const updated = replaceFencedBlock(source, 0, fencedBlocks(source)[0].source, "tab: A\n`````\n");
  assert(updated.startsWith("``````tab\n"));
  assert.equal(fencedBlocks(updated).length, 1);
  assert.throws(() => replaceFencedBlock(source, 0, "stale", "new"), /其他编辑/);
});
test("CRLF、波浪围栏、多块与未闭合块保留各自边界", () => {
  const source = "~~~tikz\r\nlatex\r\n~~~\r\n\r\n```js\r\na\r\n```\r\n\r\n````tab\r\nunclosed";
  const blocks = fencedBlocks(source);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].source, "latex\r\n");
  assert.equal(
    replaceFencedBlock(source, 0, blocks[0].source, "changed"),
    source.replace("latex\r\n", "changed\r\n"),
  );
});
