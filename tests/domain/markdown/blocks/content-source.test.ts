import { NoteCardFilter } from "@/src/domain/content/note-filter";
import test from "node:test";
import assert from "node:assert/strict";
import { contentParts, hasCodeTabs } from "@/src/domain/markdown/blocks";
import { parseMarkdown, serializeMarkdown } from "@/src/domain/markdown";
const tab = "````tab\ntab: 标准流\n```shell\necho hello\n```\n\ntab: 缓冲区\n内容\n````";
test("四反引号 CodeTab 保留尾部独立写入来源，即使只显示列表", () => {
  assert.equal(hasCodeTabs(tab), true);
  assert.deepEqual(contentParts("正文", tab, NoteCardFilter.All, true), [
    { slot: "tail", markdown: tab },
  ]);
  assert.equal(hasCodeTabs("```shell\necho tab\n```"), false);
  assert.deepEqual(contentParts("普通正文", tab, NoteCardFilter.List), [
    { slot: "tail", markdown: tab },
  ]);
  assert.deepEqual(contentParts("正文", tab), [
    { slot: "body", markdown: "正文" },
    { slot: "tail", markdown: tab },
  ]);
});
test("列表之后的 tab 编辑与往返保持原位置，不覆盖节点前面的正文", () => {
  const source = "# OS\n\n## A1.  进程通信\n\n前面的正文\n\n- 标准流\n- 缓冲区\n\n" + tab + "\n";
  const doc = parseMarkdown(source, {});
  const node = doc.root.children[0];
  assert.equal(hasCodeTabs(node.tail), true);
  assert.equal(hasCodeTabs(node.body), false);
  node.tail = node.tail.replace("echo hello", "echo edited");
  const saved = serializeMarkdown(doc);
  assert.ok(saved.indexOf("- 缓冲区") < saved.indexOf("````tab"));
  assert.ok(saved.includes("前面的正文"));
  assert.ok(saved.includes("echo edited"));
  assert.equal(hasCodeTabs(parseMarkdown(saved, {}).root.children[0].tail), true);
});
