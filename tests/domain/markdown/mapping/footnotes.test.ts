import { NodeKind } from "@/src/domain/document/model";
import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown, serializeMarkdown } from "@/src/domain/markdown";
import { createNode } from "@/src/domain/mindmap/nodes";
import { DEFAULT_STYLE } from "@/src/domain/markdown/syntax";
import { indexFootnotes, footnoteHoverText } from "@/src/domain/markdown/mapping";

test("多树脚注按引用次序编号，首个定义生效，索引不改写文档", () => {
  const source =
    "# A[^second]\n\n[^first]: First\n\n# B[^first]\n\n[^second]: **Second**\n\n# C\n\n[^second]: Duplicate\n";
  const doc = parseMarkdown(source);
  const index = indexFootnotes(doc);
  assert.equal(index.get("second")?.number, 1);
  assert.equal(index.get("first")?.number, 2);
  assert.equal(index.get("second")?.body, "**Second**");
  assert(!("uid" in index.get("second")!));
  assert.equal(serializeMarkdown(doc), source);
});

test("前置和尾部段落参与全文件脚注顺序，批注不成为正文定义", () => {
  const root = createNode({
    parent: null,
    kind: NodeKind.Heading,
    level: 1,
    text: "Root[^a]",
    tail: "[^a]: Tail definition",
    annotation: "[^b]: Annotation only",
  });
  const child = createNode({ parent: root, text: "Child[^b]", lead: "[^b]: Lead definition" });
  root.children.push(child);
  const index = indexFootnotes({
    root,
    rootFromHeading: true,
    frontmatter: "",
    preamble: "",
    style: DEFAULT_STYLE,
  });
  assert.equal(index.get("a")?.body, "Tail definition");
  assert.equal(index.get("b")?.body, "Lead definition");
  assert.equal(index.get("a")?.number, 1);
  assert.equal(index.get("b")?.number, 2);
});

test("多个节点可共享定义，节点悬停去重且忽略代码和缺失引用", () => {
  const source =
    "# A[^shared][^other][^shared]\n\n# B[^shared]\n\n[^shared]: Shared **note**\n[^other]: Other note\n";
  const doc = parseMarkdown(source);
  const index = indexFootnotes(doc);
  assert.equal(
    footnoteHoverText(doc.root.children[0].text, index),
    "Shared **note**\n\n---\n\nOther note",
  );
  assert.equal(footnoteHoverText(doc.root.children[1].text, index), "Shared **note**");
  assert.equal(footnoteHoverText("`[^shared]` \\[^shared] $[^shared]$ [^missing]", index), null);
  index.get("shared")!.body = "Updated shared definition";
  assert.equal(footnoteHoverText(doc.root.children[1].text, index), "Updated shared definition");
});

test("删除最后一个节点不删除文件级共享定义，往返仍可引用", () => {
  const source = "# A[^shared]\n\n# B[^shared]\n\n[^shared]: File-wide note\n";
  const doc = parseMarkdown(source);
  assert.equal(doc.footnotes, "[^shared]: File-wide note\n");
  assert.equal(doc.root.children[1].body, "");
  doc.root.children.pop();
  const saved = serializeMarkdown(doc);
  assert(saved.includes("[^shared]: File-wide note"));
  const reopened = parseMarkdown(saved);
  assert.equal(footnoteHoverText(reopened.root.text, indexFootnotes(reopened)), "File-wide note");
});
