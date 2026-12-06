import { App, TFile, TFolder } from "obsidian";
import {
  FolderEntryKind,
  visibleFolderPath,
  type FolderEntry,
  type FolderLink,
} from "@/src/domain/folders";
import type { FolderWorkspace } from "@/src/services/folders";

/** Vault 提供文件身份，MetadataCache 提供已解析的双链；不扫描笔记正文。 */
export async function folderEntries(
  app: App,
  path: string,
  workspace: FolderWorkspace,
): Promise<{ entries: FolderEntry[]; links: FolderLink[] }> {
  const root = app.vault.getAbstractFileByPath(path);
  if (!(root instanceof TFolder)) {
    throw new Error("文件夹不存在。");
  }
  const entries: FolderEntry[] = [];
  const visit = (folder: TFolder, parent: string | null): void => {
    entries.push({
      id: folder.path,
      path: folder.path,
      name: folder.name || app.vault.getName(),
      parent,
      kind: FolderEntryKind.Folder,
    });
    const children = [...folder.children].filter((entry) => visibleFolderPath(entry.name));
    children.sort(
      (a, b) =>
        Number(b instanceof TFolder) - Number(a instanceof TFolder) || a.name.localeCompare(b.name),
    );
    for (const child of children) {
      if (child instanceof TFolder) {
        visit(child, folder.path);
      } else if (child instanceof TFile) {
        entries.push({
          icon:
            typeof app.metadataCache.getFileCache(child)?.frontmatter?.icon === "string"
              ? { value: app.metadataCache.getFileCache(child)!.frontmatter!.icon as string }
              : undefined,
          id: child.path,
          path: child.path,
          name: child.name,
          parent: folder.path,
          kind: FolderEntryKind.File,
        });
      }
    }
  };
  visit(root, null);
  const folders = new Set(
    entries.filter((entry) => entry.kind === FolderEntryKind.Folder).map((entry) => entry.path),
  );
  for (const shortcut of (await workspace.read()).shortcuts) {
    if (folders.has(shortcut.folder) && visibleFolderPath(shortcut.target)) {
      const target = app.vault.getAbstractFileByPath(shortcut.target);
      entries.push({
        icon:
          target instanceof TFile &&
          typeof app.metadataCache.getFileCache(target)?.frontmatter?.icon === "string"
            ? { value: app.metadataCache.getFileCache(target)!.frontmatter!.icon as string }
            : undefined,
        id: "shortcut:" + shortcut.id,
        path: shortcut.target,
        name: "↗ " + (target?.name ?? shortcut.target + " (已失效)"),
        parent: shortcut.folder,
        kind: FolderEntryKind.Shortcut,
      });
    }
  }
  const visible = new Set(entries.map((entry) => entry.path));
  const links: FolderLink[] = [];
  for (const [from, targets] of Object.entries(app.metadataCache.resolvedLinks)) {
    if (visible.has(from)) {
      for (const to of Object.keys(targets)) {
        if (visible.has(to)) {
          links.push({ from, to });
        }
      }
    }
  }
  return { entries, links };
}
