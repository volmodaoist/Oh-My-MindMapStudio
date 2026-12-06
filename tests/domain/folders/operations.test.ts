import assert from "node:assert/strict";
import test from "node:test";
import { documentRoots } from "@/src/domain/document";
import {
  FolderEntryKind,
  FolderCommand,
  folderCommandWarning,
  synchronizeFolderDocument,
  normalizeFolderEdit,
  planFolderOperations,
  FolderOperationKind,
} from "@/src/domain/folders";

const initial = () =>
  synchronizeFolderDocument([
    { id: "Notes", path: "Notes", name: "Notes", parent: null, kind: FolderEntryKind.Folder },
    {
      id: "Notes/a.md",
      path: "Notes/a.md",
      name: "a.md",
      parent: "Notes",
      kind: FolderEntryKind.File,
    },
  ]);
test("目录根与文件叶子的拒绝信息准确", () => {
  assert.equal(
    folderCommandWarning(FolderEntryKind.Folder, true, FolderCommand.Delete),
    "文件夹导图模式不可以删除根节点",
  );
  assert.equal(
    folderCommandWarning(FolderEntryKind.File, false, FolderCommand.Child),
    "只有文件夹节点才能创建文件节点",
  );
  assert.equal(folderCommandWarning(FolderEntryKind.Folder, false, FolderCommand.Child), null);
});
test("新增父节点先建目录再移入原文件，Undo 先移出再删除空目录", () => {
  const previous = initial();
  const candidate = structuredClone(previous);
  const root = documentRoots(candidate)[0];
  const file = root.children[0];
  const parent = structuredClone(file);
  parent.data.attrs = {};
  parent.data.text = "Group";
  parent.children = [file];
  root.children = [parent];
  const next = normalizeFolderEdit(candidate, previous, new Set(["Notes", "Notes/a.md"]));
  const operations = planFolderOperations(previous, next);
  assert.deepEqual(
    operations.map((operation) => operation.kind),
    [FolderOperationKind.Create, FolderOperationKind.Rename],
  );
  assert.equal(operations[0].entryKind, FolderEntryKind.Folder);
  assert.equal(operations[1].destination, "Notes/Group/a.md");
  assert.deepEqual(
    planFolderOperations(next, previous).map((operation) => operation.kind),
    [FolderOperationKind.Rename, FolderOperationKind.Trash],
  );
});
test("根目录改名只产生一次 rename，后代路径跟随重绑定", () => {
  const previous = initial();
  const candidate = structuredClone(previous);
  documentRoots(candidate)[0].data.text = "Renamed";
  const next = normalizeFolderEdit(candidate, previous, new Set(["Notes", "Notes/a.md"]));
  const operations = planFolderOperations(previous, next);
  assert.equal(operations.length, 1);
  assert.equal(operations[0].destination, "Renamed");
  assert.equal(documentRoots(next)[0].children[0].data.attrs.path, "Renamed/a.md");
});
