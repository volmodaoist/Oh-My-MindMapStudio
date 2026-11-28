import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown, serializeMarkdown } from "@/src/markdown";
import { createNode } from "@/src/engine/nodes";
import { DEFAULT_STYLE } from "@/src/markdown/syntax";
import { indexFootnotes } from "@/src/engine/content";

test("多树脚注按引用次序编号，首个定义生效，索引不改写文档", () => {
  const source = "# A[^second]\n\n[^first]: First\n\n# B[^first]\n\n[^second]: **Second**\n\n# C\n\n[^second]: Duplicate\n";
  const doc = parseMarkdown(source), index = indexFootnotes(doc);
  assert.equal(index.get("second")?.number, 1); assert.equal(index.get("first")?.number, 2);
  assert.equal(index.get("second")?.body, "**Second**");
  assert.equal(index.get("second")?.uid, doc.root.children[1].id);
  assert.equal(serializeMarkdown(doc), source);
});


test("前置和尾部段落参与全文件脚注顺序，批注不成为正文定义", () => {
  const root = createNode({ parent: null, kind: "heading", level: 1, text: "Root[^a]", tail: "[^a]: Tail definition", annotation: "[^b]: Annotation only" });
  const child = createNode({ parent: root, text: "Child[^b]", lead: "[^b]: Lead definition" });
  root.children.push(child);
  const index = indexFootnotes({ root, rootFromHeading: true, frontmatter: "", preamble: "", style: DEFAULT_STYLE });
  assert.equal(index.get("a")?.body, "Tail definition");
  assert.equal(index.get("b")?.body, "Lead definition");
  assert.equal(index.get("a")?.number, 1);
  assert.equal(index.get("b")?.number, 2);
});
