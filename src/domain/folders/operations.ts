import type { MarkdownDocument, MarkdownNode } from "@/src/domain/document";
import { folderNodes } from "./document";
import { FolderEntryKind, renamedPath } from "./model";

/** 文件操作计划与执行回执共用的判别标签。 */
export enum FolderOperationKind {
  Create = "create",
  Rename = "rename",
  Trash = "trash",
  Shortcut = "shortcut",
}
export interface FolderOperation {
  kind: FolderOperationKind;
  path: string;
  destination?: string;
  entryKind: FolderEntryKind;
  shortcutId?: string;
}
/** 根据两份权威文档生成文件意图；先建容器、再移入，最后删除。 */
export function planFolderOperations(
  before: Readonly<MarkdownDocument>,
  after: Readonly<MarkdownDocument>,
): FolderOperation[] {
  const oldNodes = folderNodes(before);
  const newNodes = folderNodes(after);
  const old = new Map(oldNodes.map((node) => [node.data.attrs.id, node]));
  const current = new Map(newNodes.map((node) => [node.data.attrs.id, node]));
  const operations: FolderOperation[] = [];
  const parents = new Map(
    newNodes.flatMap((node) => node.children.map((child) => [child.data.attrs.id, node] as const)),
  );
  const moved: [string, string][] = [];
  const pathOf = (node: MarkdownNode) => node.data.attrs.path!;
  for (const node of newNodes) {
    const attrs = node.data.attrs;
    const previous = old.get(attrs.id);
    if (attrs.entryKind === FolderEntryKind.Shortcut) {
      const parent = parents.get(attrs.id);
      operations.push({
        kind: FolderOperationKind.Shortcut,
        path: attrs.path!,
        destination: parent?.data.attrs.path,
        entryKind: FolderEntryKind.Shortcut,
        shortcutId: attrs.shortcutId,
      });
      continue;
    }
    if (!previous) {
      operations.push({
        kind: FolderOperationKind.Create,
        path: attrs.path!,
        entryKind: attrs.entryKind!,
      });
      continue;
    }
    let source = pathOf(previous);
    for (const [from, to] of moved) {
      source = renamedPath(source, from, to);
    }
    if (source !== attrs.path) {
      operations.push({
        kind: FolderOperationKind.Rename,
        path: source,
        destination: attrs.path,
        entryKind: attrs.entryKind!,
      });
      if (attrs.entryKind === FolderEntryKind.Folder) {
        moved.push([source, attrs.path!]);
      }
    }
  }
  const removed = oldNodes.filter((node) => !current.has(node.data.attrs.id));
  const removedPaths = new Set(removed.map(pathOf));
  for (const node of removed) {
    const attrs = node.data.attrs;
    if (
      attrs.entryKind !== FolderEntryKind.Shortcut &&
      [...removedPaths].some((path) => path !== attrs.path && attrs.path!.startsWith(path + "/"))
    ) {
      continue;
    }
    let path = attrs.path!;
    for (const [from, to] of moved) {
      path = renamedPath(path, from, to);
    }
    operations.push({
      kind: FolderOperationKind.Trash,
      path,
      entryKind: attrs.entryKind!,
      shortcutId: attrs.shortcutId,
    });
  }
  return operations;
}
