import type { DisplayIcon } from "@/src/domain/content";
/** 文件夹导图只投影真实路径；不把目录结构序列化成 Markdown。 */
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
