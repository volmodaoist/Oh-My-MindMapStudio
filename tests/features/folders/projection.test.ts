import test from "node:test";
import assert from "node:assert/strict";
import { folderProjection } from "@/src/features/folders";
import { FolderEntryKind } from "@/src/domain/folders";
test("目录为分支，文件为叶子，双链与快捷方式均生成投影连线", () => {
  const entries = [
    { id: "/", path: "/", parent: null, name: "Vault", kind: FolderEntryKind.Folder },
    { id: "a.md", path: "a.md", parent: "/", name: "a", kind: FolderEntryKind.File },
    { id: "b.md", path: "b.md", parent: "/", name: "b", kind: FolderEntryKind.File },
    {
      id: "shortcut:x",
      path: "a.md",
      parent: "/",
      name: "a shortcut",
      kind: FolderEntryKind.Shortcut,
    },
  ];
  const doc = folderProjection(entries, [{ from: "a.md", to: "b.md" }]);
  assert.equal(doc.root.children.length, 3);
  assert.equal(doc.root.children[0].rels?.[0].to, "b.md");
  assert.equal(doc.root.children[2].rels?.[0].to, "a.md");
  assert(doc.root.children.every((node) => node.parent === doc.root));
});
