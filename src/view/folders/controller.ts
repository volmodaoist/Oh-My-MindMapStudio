import {
  FolderCommand,
  FolderEntryKind,
  folderCommandWarning,
  folderNodes,
} from "@/src/domain/folders";
import {
  NodeInsertion,
  walkMap,
  type MindNode,
  type Relation,
  type MindDoc,
} from "@/src/domain/mindmap/nodes";
import { documentFromCanvas, documentToCanvas } from "@/src/domain/markdown/projection";
import { normalizeNote, unescapeNote } from "@/src/domain/markdown";
import type { FolderEditor } from "@/src/services/folders";
import { MindMapCanvas, type CanvasOptions } from "@/src/view/canvas";
import { fileDisplayIcon } from "@/src/view/components/icons";

/** 目录界面只转换显示和提交意图；权限规则与文件写入交由服务。 */
export class FolderCanvasController {
  readonly canvas: MindMapCanvas;
  private baseline = "";
  private bodies = new Map<string, string>();
  private links = new Map<string, Relation[]>();
  private release: () => void;
  private references = true;
  private writing = false;
  private notice: (message: string) => void;
  constructor(
    container: HTMLElement,
    readonly editor: FolderEditor,
    options: CanvasOptions,
  ) {
    this.notice = (message) => options.host?.notice?.(message);
    this.canvas = new MindMapCanvas(container, {
      ...options,
      editable: true,
      canCreateTree: () => false,
      canInsert: (node, action) =>
        this.allowed(
          node,
          action === NodeInsertion.Child
            ? FolderCommand.Child
            : action === NodeInsertion.Parent
              ? FolderCommand.Parent
              : FolderCommand.Sibling,
        ),
      canDelete: (node) => this.allowed(node, FolderCommand.Delete),
      acceptsDropTarget: (node) => node.documentData?.attrs.entryKind === FolderEntryKind.Folder,
      onChange: (document) => void this.changed(document),
      onUndo: () => void editor.history().catch((error) => this.notice(String(error))),
      onRedo: () => void editor.history(true).catch((error) => this.notice(String(error))),
      prepareBody: (node) => this.prepareBody(node),
      referenceRelations: (node) => (this.references ? (this.links.get(node.id) ?? []) : []),
      referencesVisible: () => this.references,
      onToggleReferences: () => {
        this.references = !this.references;
        this.canvas.render();
      },
    });
    this.release = editor.subscribe(() => this.show());
    this.show();
  }
  private allowed(node: MindNode, command: FolderCommand): boolean {
    const kind = node.documentData?.attrs.entryKind ?? FolderEntryKind.File;
    const warning = folderCommandWarning(kind, !node.parent || !!node.parent.virtual, command);
    if (warning) {
      this.notice(warning);
    }
    return !warning;
  }
  private show(): void {
    const source = this.editor.document;
    if (!source) {
      return;
    }
    const selection = this.canvas.getPrimary()?.anchor;
    const document = documentToCanvas(structuredClone(source));
    const paths = new Map<string, MindNode>();
    const ids = new Map<string, MindNode>();
    const icons = new Map(
      this.editor.displayEntries.map((entry) => [entry.path, entry.icon?.value]),
    );
    walkMap(document.root, (node) => {
      const attrs = node.documentData!.attrs;
      ids.set(attrs.id!, node);
      node.displayIcon = fileDisplayIcon(attrs.path!, attrs.entryKind!, icons.get(attrs.path!));
      if (attrs.entryKind === FolderEntryKind.File) {
        paths.set(attrs.path!, node);
      }
      if (attrs.entryKind !== FolderEntryKind.Folder && attrs.path?.endsWith(".md")) {
        const body = attrs.id && this.bodies.get(attrs.id);
        node.body = body ? normalizeNote(body, true) : " ";
      }
    });
    this.links.clear();
    for (const link of this.editor.referenceLinks) {
      const from = paths.get(link.from);
      const to = paths.get(link.to);
      if (from && to && from !== to) {
        const links = this.links.get(from.id) ?? [];
        links.push({ to: to.anchor!, label: "" });
        this.links.set(from.id, links);
      }
    }
    for (const node of ids.values()) {
      const attrs = node.documentData!.attrs;
      const target = paths.get(attrs.path!);
      if (attrs.entryKind === FolderEntryKind.Shortcut && target) {
        this.links.set(node.id, [{ to: target.anchor!, label: "↗" }]);
      }
    }
    this.baseline = this.editor.text;
    this.canvas.setDoc(document, false);
    const selected = selection && ids.get(selection);
    if (selected) {
      this.canvas.select(selected);
      this.canvas.ensureVisible(selected);
    }
  }
  private async prepareBody(node: MindNode): Promise<void> {
    const attrs = node.documentData?.attrs;
    if (!attrs || attrs.entryKind === FolderEntryKind.Folder) {
      return;
    }
    const body = await this.editor.readBody(attrs.id!);
    this.bodies.set(attrs.id!, body);
    node.body = normalizeNote(body, true);
  }
  private async changed(document: MindDoc): Promise<void> {
    if (this.writing) {
      return;
    }
    this.writing = true;
    walkMap(document.root, (node) => {
      node.anchor ??= node.id;
    });
    const candidate = documentFromCanvas(document);
    try {
      for (const node of folderNodes(candidate)) {
        const id = node.data.attrs.id;
        const baseline = id ? this.bodies.get(id) : undefined;
        if (id && baseline !== undefined) {
          const content = unescapeNote(node.data.source.body ?? "");
          if (content !== baseline) {
            await this.editor.updateBody(id, content, baseline);
            this.bodies.set(id, content);
          }
        }
        // 正文是真实文件的内容，不复制到目录伴生 Markdown。
        delete node.data.source.body;
      }
      await this.editor.submit(candidate, this.baseline);
    } catch (error) {
      this.notice(String(error));
      this.show();
    } finally {
      this.writing = false;
    }
  }
  destroy(): void {
    this.release();
    this.canvas.destroy();
  }
}
