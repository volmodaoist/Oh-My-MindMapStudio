import assert from "node:assert/strict";
import test from "node:test";
import { documentRoots } from "@/src/domain/document";
import { FolderEntryKind, FolderOperationKind, type FolderOperation } from "@/src/domain/folders";
import { FolderEditor, type FolderRepository } from "@/src/services/folders";

function fixture() {
  let metadata = "";
  let fail = false;
  const operations: FolderOperation[][] = [];
  const repository: FolderRepository = {
    path: "Notes",
    snapshot: async () => ({
      entries: [
        { id: "Notes", path: "Notes", name: "Notes", parent: null, kind: FolderEntryKind.Folder },
        {
          id: "Notes/a.md",
          path: "Notes/a.md",
          name: "a.md",
          parent: "Notes",
          kind: FolderEntryKind.File,
        },
      ],
      links: [{ from: "Notes/a.md", to: "Notes/b.md" }],
      occupied: new Set(["Notes", "Notes/a.md"]),
    }),
    readMetadata: async () => metadata,
    processMetadata: async (update) => (metadata = update(metadata)),
    execute: async (plan) => {
      if (fail) {
        throw Error("IO failed");
      }
      operations.push(plan);
    },
    readBody: async () => "# A\nBody\n",
    updateBody: async () => {},
  };
  return {
    editor: new FolderEditor(repository),
    operations,
    metadata: () => metadata,
    fail: () => (fail = true),
  };
}
test("配色与批注写到伴生 Markdown，自动引用不进入持久 rel", async () => {
  const fixtureData = fixture();
  const { editor, operations } = fixtureData;
  await editor.refresh();
  const candidate = structuredClone(editor.document!);
  documentRoots(candidate)[0].children[0].data.attrs.note = "说明";
  await editor.submit(candidate, editor.text);
  assert(fixtureData.metadata().includes('note:"说明"'));
  assert(!fixtureData.metadata().includes("rel:"));
  assert.deepEqual(operations[0], []);
  await editor.history();
  assert(!fixtureData.metadata().includes("说明"));
  await editor.history(true);
  assert(fixtureData.metadata().includes("说明"));
});
test("文件操作失败不会提交元信息，旧视图基线不能覆盖新文档", async () => {
  const { editor, fail } = fixture();
  await editor.refresh();
  const original = editor.text;
  const candidate = structuredClone(editor.document!);
  documentRoots(candidate)[0].data.text = "Other";
  fail();
  await assert.rejects(editor.submit(candidate, original), /IO failed/);
  assert.equal(editor.text, original);
  await assert.rejects(editor.submit(candidate, "stale"), /目录已发生变化/);
});
test("重命名通过服务生成文件计划，纯正文访问通过 Repository", async () => {
  const { editor, operations } = fixture();
  await editor.refresh();
  const candidate = structuredClone(editor.document!);
  const file = documentRoots(candidate)[0].children[0];
  file.data.text = "renamed";
  await editor.submit(candidate, editor.text);
  assert.equal(operations[0][0].kind, FolderOperationKind.Rename);
  assert.equal(operations[0][0].destination, "Notes/renamed.md");
  assert.equal(await editor.readBody(file.data.attrs.id!), "# A\nBody\n");
});
