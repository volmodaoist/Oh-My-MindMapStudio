import test from "node:test";
import assert from "node:assert/strict";
import {
  footnoteDefinitions,
  footnoteReferences,
  splitTrailingFootnotes,
} from "@/src/domain/markdown/syntax";

test("定义与缩进续行被索引，同列正文保持独立", () => {
  const source = "[^named]: **Note**\n  next line\n\n  third line\nOutside[^named]\n";
  assert.deepEqual(footnoteDefinitions(source), [
    { id: "named", body: "**Note**\nnext line\n\nthird line", lineStart: 0, lineEnd: 3 },
  ]);
  assert.deepEqual(footnoteReferences(source), ["named"]);
});
test("代码、公式、转义和定义正文中的引用不占编号", () => {
  const source =
    "````tab\n[^fake]: code\n```\n[^inside]\n````\n    [^code]: indented\n`[^inline]` $[^math]$ \\[^escape]\n[^a]: ignored[^inside]\nText[^a] and **bold[^b]**";
  assert.deepEqual(
    footnoteDefinitions(source).map((def) => def.id),
    ["a"],
  );
  assert.deepEqual(footnoteReferences(source), ["a", "b"]);
});
test("节点备注片段开头的分隔线不是文档 frontmatter", () => {
  const source = "---\n\n[^note]: Definition\nText[^note]";
  assert.equal(footnoteDefinitions(source, false)[0].body, "Definition");
  assert.deepEqual(footnoteReferences(source, false), ["note"]);
});

test("文件末尾定义保持原文，围栏和夹在正文中的定义不移动", () => {
  const source =
    "# A\r\n\r\nBody\r\n\r\n[^shared]: Shared\r\n    Continued\r\n\r\n[^other]: Other\r\n";
  const split = splitTrailingFootnotes(source);
  assert.equal(split.content + split.footnotes, source);
  assert.equal(split.footnotes, "[^shared]: Shared\r\n    Continued\r\n\r\n[^other]: Other\r\n");
  const interleaved = "# A\n[^a]: Definition\nBody after\n";
  assert.deepEqual(splitTrailingFootnotes(interleaved), { content: interleaved });
  const fenced = "# A\n```text\n[^a]: Code\n```\n";
  assert.deepEqual(splitTrailingFootnotes(fenced), { content: fenced });
});
