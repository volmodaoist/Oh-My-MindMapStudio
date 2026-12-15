import test from "node:test";
import assert from "node:assert/strict";
import {
  FolderEntryKind,
  folderNodes,
  folderLabel,
  synchronizeFolderDocument,
  normalizeFolderEdit,
  visibleFolderPath,
  folderSidecarPath,
} from "@/src/domain/folders";
import { documentRoots, NodeKind } from "@/src/domain/document";
import { serializeDocument, parseDocument } from "@/src/domain/markdown";
const entries = [
  { id: "Notes", path: "Notes", name: "Notes", parent: null, kind: FolderEntryKind.Folder },
  {
    id: "Notes/a.md",
    path: "Notes/a.md",
    name: "a.md",
    parent: "Notes",
    kind: FolderEntryKind.File,
  },
];
test("伴生文件采用同一文档契约，路径及节点属性 Markdown 往返保留", () => {
  const document = synchronizeFolderDocument(entries);
  const file = documentRoots(document)[0].children[0];
  file.data.attrs.note = "说明";
  file.data.attrs.color = "#123456";
  file.data.attrs.fold = true;
  const parsed = parseDocument(serializeDocument(document));
  const saved = documentRoots(parsed)[0].children[0].data;
  assert.equal(saved.attrs.path, "Notes/a.md");
  assert.equal(saved.attrs.entryKind, FolderEntryKind.File);
  assert.equal(saved.attrs.note, "说明");
  assert.equal(saved.attrs.fold, true);
  assert.equal(saved.attrs.color, "#123456");
  assert.equal(saved.text, "a.md");
});
test("快照刷新保留格式、批注及稳定引用身份", () => {
  const previous = synchronizeFolderDocument(entries);
  const file = documentRoots(previous)[0].children[0];
  file.data.source.raw = "⭐ ==a.md==";
  file.data.text = "⭐ a.md";
  file.data.attrs.note = "批注";
  const next = synchronizeFolderDocument(entries, previous);
  const saved = documentRoots(next)[0].children[0];
  assert.equal(saved.data.attrs.id, file.data.attrs.id);
  assert.equal(saved.data.source.raw, "⭐ ==a.md==");
  assert.equal(saved.data.attrs.note, "批注");
});
test("元信息与标记不改变文件路径，标题重命名保留后缀", () => {
  const previous = synchronizeFolderDocument(entries);
  const edited = structuredClone(previous);
  const file = documentRoots(edited)[0].children[0];
  file.data.text = "⭐ a.md";
  file.data.attrs.note = "注释";
  assert.equal(
    folderNodes(normalizeFolderEdit(edited, previous, new Set()))[1].data.attrs.path,
    "Notes/a.md",
  );
  file.data.text = "Renamed";
  assert.equal(
    folderNodes(normalizeFolderEdit(edited, previous, new Set()))[1].data.attrs.path,
    "Notes/Renamed.md",
  );
  assert.equal(folderLabel("<mark>⭐ a.md</mark>"), "a.md");
});
test("目录根不可删除、文件不可有孩子，新增父节点是目录", () => {
  const previous = synchronizeFolderDocument(entries);
  assert.throws(
    () => normalizeFolderEdit({ ...previous, blocks: [] }, previous, new Set()),
    /文件夹导图模式不可以删除根节点/,
  );
  const edited = structuredClone(previous);
  const root = documentRoots(edited)[0];
  const file = root.children[0];
  const child = structuredClone(file);
  child.data.attrs = {};
  child.data.uid = "new";
  child.data.text = "";
  child.data.source.kind = NodeKind.List;
  file.children.push(child);
  assert.throws(
    () => normalizeFolderEdit(edited, previous, new Set()),
    /只有文件夹节点才能创建文件节点/,
  );
  file.children = [];
  const parent = structuredClone(child);
  parent.children = [file];
  root.children = [parent];
  const normalized = normalizeFolderEdit(edited, previous, new Set());
  assert.equal(
    documentRoots(normalized)[0].children[0].data.attrs.entryKind,
    FolderEntryKind.Folder,
  );
});
test("点或下划线前缀跳过整条隐藏路径，伴生文档位于绑定目录内", () => {
  assert(!visibleFolderPath("Notes/_private/a.md"));
  assert(!visibleFolderPath("Notes/.hidden.md"));
  assert(visibleFolderPath("Notes/a.md"));
  assert.equal(folderSidecarPath("Notes", "Notes"), "Notes/.Notes.mindmap.md");
});

test("快捷方式与真实目标允许共享路径，不影响批注或新节点保存", () => {
  const previous = synchronizeFolderDocument([
    { id: "Notes", path: "Notes", name: "Notes", parent: null, kind: FolderEntryKind.Folder },
    {
      id: "shortcut:s",
      path: "Notes/a.md",
      name: "↗ a.md",
      parent: "Notes",
      kind: FolderEntryKind.Shortcut,
    },
    {
      id: "Notes/a.md",
      path: "Notes/a.md",
      name: "a.md",
      parent: "Notes",
      kind: FolderEntryKind.File,
    },
  ]);
  const candidate = structuredClone(previous);
  documentRoots(candidate)[0].children[1].data.attrs.note = "Annotation";
  const next = normalizeFolderEdit(candidate, previous, new Set(["Notes/a.md"]));
  assert.equal(documentRoots(next)[0].children[1].data.attrs.note, "Annotation");
});
