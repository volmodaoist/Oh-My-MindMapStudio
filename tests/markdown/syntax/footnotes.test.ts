import test from "node:test";
import assert from "node:assert/strict";
import { footnoteDefinitions, footnoteReferences } from "@/src/markdown/syntax";

test("定义与缩进续行被索引，同列正文保持独立", () => {
  const source = "[^named]: **Note**\n  next line\n\n  third line\nOutside[^named]\n";
  assert.deepEqual(footnoteDefinitions(source), [{ id: "named", body: "**Note**\nnext line\n\nthird line", lineStart: 0, lineEnd: 3 }]);
  assert.deepEqual(footnoteReferences(source), ["named"]);
});
test("代码、公式、转义和定义正文中的引用不占编号", () => {
  const source = "````tab\n[^fake]: code\n```\n[^inside]\n````\n    [^code]: indented\n`[^inline]` $[^math]$ \\[^escape]\n[^a]: ignored[^inside]\nText[^a] and **bold[^b]**";
  assert.deepEqual(footnoteDefinitions(source).map(def => def.id), ["a"]);
  assert.deepEqual(footnoteReferences(source), ["a", "b"]);
});
test("节点备注片段开头的分隔线不是文档 frontmatter", () => {
  const source = "---\n\n[^note]: Definition\nText[^note]";
  assert.equal(footnoteDefinitions(source, false)[0].body, "Definition");
  assert.deepEqual(footnoteReferences(source, false), ["note"]);
});
