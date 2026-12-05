import test from "node:test";
import assert from "node:assert/strict";
import {
  type MarkdownDocument,
  DocumentEditMode,
  BranchSide,
  documentRoots,
  documentEditMode,
} from "@/src/domain/document";
import { DocumentSession } from "@/src/services/document";

test("文件策略仅允许 .mindmap.md 持久保存导图元信息", () => {
  assert.equal(documentEditMode("a.md"), DocumentEditMode.ContentOnly);
  assert.equal(documentEditMode("a.MINDMAP.MD"), DocumentEditMode.Mindmap);
});
test("普通 Markdown 元信息修改不写盘，正文仍可保存", async () => {
  const original = "---\ntags: [react]\n---\n\n# React\n\n## A %%side:right;fold:1%%\n\n旧正文\n";
  let disk = original;
  let writes = 0;
  const session = new DocumentSession(
    original,
    {
      process: async (update) => {
        writes++;
        disk = update(disk);
        return disk;
      },
    },
    () => ({}),
    () => DocumentEditMode.ContentOnly,
  );
  const changed: MarkdownDocument = structuredClone(session.document);
  changed.frontmatter = "---\nmindmap-theme: rainbow\n---";
  const node = documentRoots(changed)[0].children[0];
  node.data.attrs.side = BranchSide.Left;
  node.data.attrs.fold = false;
  node.data.attrs.note = "临时批注";
  session.submit(changed, original);
  assert.equal(session.text, original);
  await session.flush();
  assert.equal(writes, 0);
  node.data.source.body = "新正文";
  session.submit(changed, original);
  await session.flush();
  assert(disk.includes("新正文"));
  assert(disk.includes("tags: [react]"));
  assert(disk.includes("%%side:right;fold:1%%"));
  assert(!disk.includes("临时批注"));
  assert(!disk.includes("mindmap-theme"));
});
test("无属性头的普通笔记不会因为改主题增加空行或属性头", () => {
  const original = "# Root\n";
  const session = new DocumentSession(
    original,
    { process: async (update) => update(original) },
    () => ({}),
    () => DocumentEditMode.ContentOnly,
  );
  assert.equal(session.submitText("---\nmindmap: true\n---\n\n# Root\n"), false);
  assert.equal(session.text, original);
});
