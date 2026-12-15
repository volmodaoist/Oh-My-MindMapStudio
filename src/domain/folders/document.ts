import {
  DocumentBlockKind,
  NodeKind,
  documentRoots,
  type MarkdownDocument,
  type MarkdownNode,
} from "@/src/domain/document";
import { plainText, splitMarkers } from "@/src/domain/content";
import { FolderEntryKind, renamedPath, type FolderEntry } from "./model";

/** 文件名比较忽略导图标记和行内格式；上色、高亮不会重命名真实文件。 */
export function folderLabel(text: string): string {
  return splitMarkers(plainText(text))
    .rest.replace(/^\[(?: |x|X)\]\s*/, "")
    .replace(/^↗\s*/, "")
    .trim();
}
export function folderNodes(document: Readonly<MarkdownDocument>): MarkdownNode[] {
  const out: MarkdownNode[] = [];
  const queue = [...documentRoots(document)];
  for (let index = 0; index < queue.length; index++) {
    const node = queue[index];
    out.push(node);
    queue.push(...node.children);
  }
  return out;
}
const identity = () => "f_" + crypto.randomUUID().replace(/-/g, "");
const escaped = (text: string) => text.replace(/([\\`*_[\]<>])/g, "\\$1");

/** 根据文件系统事实合并节点元信息；保留原文、批注、配色和同级排序，复杂度 O(n log n)。 */
export function synchronizeFolderDocument(
  entries: FolderEntry[],
  previous?: MarkdownDocument,
): MarkdownDocument {
  const rootEntry = entries.find((entry) => entry.parent === null);
  if (!rootEntry) {
    throw Error("文件夹不存在。");
  }
  if (previous && documentRoots(previous).length !== 1) {
    throw Error("文件夹导图只允许一个根节点。");
  }
  const old = folderNodes(previous ?? emptyDocument());
  const key = (node: MarkdownNode) =>
    node.data.attrs.shortcutId ? "shortcut:" + node.data.attrs.shortcutId : node.data.attrs.path;
  const byPath = new Map(old.map((node) => [key(node), node]));
  const order = new Map(old.map((node, index) => [node.data.attrs.id, index]));
  const nodes = new Map<string, MarkdownNode>();
  for (const entry of entries) {
    const cached = byPath.get(entry.id.startsWith("shortcut:") ? entry.id : entry.path);
    const id = cached?.data.attrs.id ?? identity();
    const data = cached
      ? structuredClone(cached.data)
      : {
          uid: id,
          text: entry.name,
          source: {
            raw: escaped(entry.name),
            derivedText: entry.name,
            kind: NodeKind.List,
            level: 0,
            bullet: "-",
          },
          attrs: {},
        };
    data.attrs = { ...data.attrs, id, path: entry.path, entryKind: entry.kind };
    if (entry.kind === FolderEntryKind.Shortcut) {
      data.attrs.shortcutId = entry.id.slice("shortcut:".length);
    } else {
      delete data.attrs.shortcutId;
    }
    if (entry.parent === null) {
      data.source.kind = NodeKind.Heading;
      data.source.level = 1;
    }
    nodes.set(entry.id, { data, children: [] });
  }
  for (const entry of entries) {
    if (entry.parent !== null) {
      nodes.get(entry.parent)?.children.push(nodes.get(entry.id)!);
    }
  }
  for (const node of nodes.values()) {
    node.children.sort(
      (a, b) => (order.get(a.data.attrs.id) ?? Infinity) - (order.get(b.data.attrs.id) ?? Infinity),
    );
  }
  return {
    ...(previous ?? emptyDocument()),
    blocks: [{ kind: DocumentBlockKind.Tree, root: nodes.get(rootEntry.id)! }],
  };
}
function emptyDocument(): MarkdownDocument {
  const frontmatter = "---\nmindmap: true\nmindmap-folder: true\n---";
  return {
    source: { frontmatter, gap: "\n\n", body: "" },
    frontmatter,
    blocks: [],
    style: {
      indent: "\t",
      bullet: "-",
      blankBeforeList: false,
      blankBeforeHeading: true,
      maxHeadingLevel: 6,
    },
  };
}
/** 外部重命名只重绑定路径并替换文件名；格式、标记、批注和引用身份继续保留。 */
export function rebindFolderPaths(document: MarkdownDocument, before: string, after: string): void {
  for (const node of folderNodes(document)) {
    const path = node.data.attrs.path;
    if (!path) {
      continue;
    }
    node.data.attrs.path = renamedPath(path, before, after);
    if (path === before) {
      const oldName = before.split("/").pop()!;
      const newName = after.split("/").pop()!;
      node.data.text = node.data.text.replace(oldName, newName);
      node.data.source.raw = node.data.source.raw.replace(oldName, newName);
      node.data.source.derivedText = node.data.source.derivedText.replace(oldName, newName);
    }
  }
}
/** 提交前分配真实目标路径；文件节点保持叶子，目录根不可删或变成多树。 */
export function normalizeFolderEdit(
  candidate: MarkdownDocument,
  previous: Readonly<MarkdownDocument>,
  occupied: ReadonlySet<string>,
): MarkdownDocument {
  const document = structuredClone(candidate);
  const roots = documentRoots(document);
  const oldRoot = documentRoots(previous)[0];
  if (!roots.length || roots[0].data.attrs.id !== oldRoot?.data.attrs.id) {
    throw Error("文件夹导图模式不可以删除根节点");
  }
  if (roots.length !== 1) {
    throw Error("文件夹导图只允许一个根节点。");
  }
  const byId = new Map(folderNodes(previous).map((node) => [node.data.attrs.id, node]));
  const assigned = new Set<string>();
  const walk = (node: MarkdownNode, parent: MarkdownNode | null): void => {
    const old = node.data.attrs.id ? byId.get(node.data.attrs.id) : undefined;
    const kind =
      old?.data.attrs.entryKind ??
      (node.children.length ? FolderEntryKind.Folder : FolderEntryKind.File);
    if (kind !== FolderEntryKind.Folder && node.children.length) {
      throw Error("只有文件夹节点才能创建文件节点");
    }
    const label = folderLabel(node.data.text);
    const oldLabel = old && folderLabel(old.data.text);
    let name =
      old && label === oldLabel ? old.data.attrs.path!.split("/").pop()! : label || "Untitled";
    if (!parent && oldRoot.data.attrs.path === "/") {
      name = folderLabel(oldRoot.data.text) || "Vault";
    }
    if (!name || /[/\\\0\r\n]/.test(name) || name === "." || name === "..") {
      throw Error("文件或文件夹名称无效。");
    }
    if (kind === FolderEntryKind.File && !name.includes(".")) {
      const oldPath = old?.data.attrs.path ?? "";
      const extension = oldPath.endsWith(".mindmap.md")
        ? ".mindmap.md"
        : (/\.[^./]+$/.exec(oldPath)?.[0] ?? ".md");
      name += extension;
    }
    const parentPath =
      parent?.data.attrs.path ?? oldRoot.data.attrs.path!.split("/").slice(0, -1).join("/");
    let path =
      kind === FolderEntryKind.Shortcut
        ? old!.data.attrs.path!
        : (parentPath && parentPath !== "/" ? parentPath + "/" : "") + name;
    if (!parent && oldRoot.data.attrs.path === "/") {
      path = "/";
    }
    if (!old) {
      const original = path;
      let suffix = 1;
      while (occupied.has(path) || assigned.has(path)) {
        const extension =
          kind === FolderEntryKind.File ? (/\.[^./]+$/.exec(original)?.[0] ?? "") : "";
        path = original.slice(0, original.length - extension.length) + " " + suffix++ + extension;
      }
    }
    if (kind !== FolderEntryKind.Shortcut && assigned.has(path)) {
      throw Error("目标目录已有同名节点。");
    }
    if (kind !== FolderEntryKind.Shortcut) {
      assigned.add(path);
    }
    node.data.attrs = {
      ...node.data.attrs,
      id: node.data.attrs.id ?? identity(),
      path,
      entryKind: kind,
    };
    for (const child of node.children) {
      walk(child, node);
    }
  };
  walk(roots[0], null);
  return document;
}
