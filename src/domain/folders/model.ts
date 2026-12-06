import type { DisplayIcon } from "@/src/domain/content";
/** 文件系统事实快照；持久编辑数据仍使用统一 MarkdownDocument。 */
export enum FolderEntryKind {
  Folder = "folder",
  File = "file",
  Shortcut = "shortcut",
}
export enum FolderWorkspaceVersion {
  V1 = "1",
}
export interface FolderEntry {
  icon?: DisplayIcon;
  id: string;
  path: string;
  name: string;
  parent: string | null;
  kind: FolderEntryKind;
}
export interface FolderShortcut {
  id: string;
  folder: string;
  target: string;
}
export interface FolderWorkspaceData {
  version: FolderWorkspaceVersion;
  shortcuts: FolderShortcut[];
}
export interface FolderLink {
  from: string;
  to: string;
}
/** 路径重命名包含目录后代，避免字符串前缀误命中同名目录。 */
export function renamedPath(path: string, before: string, after: string): string {
  return path === before
    ? after
    : path.startsWith(before + "/")
      ? after + path.slice(before.length)
      : path;
}
/** 不允许把目录移到自身/后代，也不覆盖已有文件。 */
export function moveDestination(
  source: string,
  folder: string,
  exists: (path: string) => boolean,
): string {
  const base = source.split("/").pop()!;
  const next = folder === "/" ? base : folder + "/" + base;
  if (folder === source || folder.startsWith(source + "/")) {
    throw new Error("不能将目录移入自身或子目录。");
  }
  if (next !== source && exists(next)) {
    throw new Error("目标目录已有同名文件或文件夹。");
  }
  return next;
}

/** 隐藏条目不进入目录导图；任何一级目录名前缀都参与过滤。 */
export function visibleFolderPath(path: string): boolean {
  return path.split("/").every((part) => !part.startsWith(".") && !part.startsWith("_"));
}
/** 特殊导图保存在绑定目录内，名称随该目录命名。 */
export function folderSidecarPath(path: string, name: string): string {
  return (path && path !== "/" ? path + "/" : "") + "." + name + ".mindmap.md";
}
