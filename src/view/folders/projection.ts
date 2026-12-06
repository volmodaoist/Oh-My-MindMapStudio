import { fileDisplayIcon } from "@/src/view/components/icons/file-icons";
import { FolderEntryKind, type FolderEntry, type FolderLink } from "@/src/domain/folders";
import { createNode, type MindDoc, type MindNode } from "@/src/domain/mindmap/nodes";
import { NodeKind } from "@/src/domain/document";
import { DEFAULT_STYLE } from "@/src/domain/markdown/syntax";

/** 文件身份使用路径/快捷方式 ID；双链连线只属于投影，不写进笔记。 */
export function folderProjection(entries: FolderEntry[], links: FolderLink[]): MindDoc {
  const nodes = new Map<string, MindNode>();
  const paths = new Map<string, MindNode>();
  for (const entry of entries) {
    const node = createNode({
      displayIcon: fileDisplayIcon(entry.path, entry.kind, entry.icon?.value),
      id: entry.id,
      parent: null,
      text: entry.name,
      kind: entry.parent === null ? NodeKind.Heading : NodeKind.List,
      level: entry.parent === null ? 1 : 0,
      anchor: entry.id,
    });
    nodes.set(entry.id, node);
    if (entry.kind === FolderEntryKind.File) {
      paths.set(entry.path, node);
    }
  }
  const rootEntry = entries.find((entry) => entry.parent === null)!;
  const root = nodes.get(rootEntry.id)!;
  for (const entry of entries) {
    const node = nodes.get(entry.id)!;
    const parent = entry.parent && nodes.get(entry.parent);
    if (parent) {
      node.parent = parent;
      node.depth = parent.depth + 1;
      parent.children.push(node);
    }
  }
  for (const entry of entries) {
    const target = paths.get(entry.path);
    if (entry.kind === FolderEntryKind.Shortcut && target) {
      nodes.get(entry.id)!.rels = [{ to: target.anchor!, label: "↗" }];
    }
  }
  for (const link of links) {
    const from = paths.get(link.from);
    const to = paths.get(link.to);
    if (from && to && from !== to) {
      (from.rels ??= []).push({ to: to.anchor!, label: "" });
    }
  }
  return {
    root,
    rootFromHeading: true,
    frontmatter: "",
    preamble: "",
    style: { ...DEFAULT_STYLE },
  };
}
