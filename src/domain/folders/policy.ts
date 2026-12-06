import { FolderEntryKind } from "./model";

/** 文件夹模式的结构能力；普通导图不受此策略限制。 */
export enum FolderCommand {
  Child = "child",
  Sibling = "sibling",
  Parent = "parent",
  Delete = "delete",
}
export function folderCommandWarning(
  kind: FolderEntryKind,
  root: boolean,
  command: FolderCommand,
): string | null {
  if (root && command === FolderCommand.Delete) {
    return "文件夹导图模式不可以删除根节点";
  }
  if (root && (command === FolderCommand.Parent || command === FolderCommand.Sibling)) {
    return "文件夹导图只有一个根节点，不可以创建根节点的父节点或兄弟节点。";
  }
  if (kind !== FolderEntryKind.Folder && command === FolderCommand.Child) {
    return "只有文件夹节点才能创建文件节点";
  }
  return null;
}
