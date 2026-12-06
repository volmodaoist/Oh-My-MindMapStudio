import { isStructure } from "@/src/domain/mindmap/layout";
import { edgeFromFrontmatter, isThemeId } from "@/src/view/components/themes";
import { MiniMap } from "@/src/view/components/minimap";
import { createSerialQueue } from "@/src/shared/concurrency";
import {
  FolderCommand,
  FolderEntryKind,
  folderCommandWarning,
  folderNodes,
  folderSidecarPath,
} from "@/src/domain/folders";
import {
  NodeInsertion,
  walkMap,
  type MindNode,
  type Relation,
  type MindDoc,
} from "@/src/domain/mindmap/nodes";
import { documentFromCanvas, documentToCanvas } from "@/src/domain/markdown/projection";
import {
  normalizeNote,
  unescapeNote,
  frontmatterValue,
  setFrontmatterValue,
} from "@/src/domain/markdown";
import type { FolderEditor } from "@/src/services/folders";
import { MindMapCanvas, type CanvasOptions } from "@/src/view/canvas";
import { fileDisplayIcon } from "@/src/view/components/icons";

/** 目录界面只转换显示和提交意图；权限规则与文件写入交由服务。 */
export class FolderCanvasController {
  readonly canvas: MindMapCanvas;
  private baseline = "";
  private bodies = new Map<string, string>();
  contentPath: string | undefined;
  private links = new Map<string, Relation[]>();
  private release: () => void;
  private references = true;
  private hiddenVisible = false;
  private selection: string | null = null;
  private applying = false;
  private enqueue = createSerialQueue();
  private notice: (message: string) => void;
  private minimap: MiniMap | null = null;
  private defaults: Pick<CanvasOptions, "structure" | "theme">;
  constructor(
    container: HTMLElement,
    readonly editor: FolderEditor,
    options: CanvasOptions,
  ) {
    this.notice = (message) => options.host?.notice?.(message);
    this.defaults = { theme: options.theme, structure: options.structure };
    this.canvas = new MindMapCanvas(container, {
      ...options,
      editable: true,
      deferInsertionSave: true,
      onLockChange: options.onLockChange ?? (() => {}),
      showHidden: () => this.hiddenVisible,
      onToggleHidden: () => {
        this.hiddenVisible = !this.hiddenVisible;
        this.show();
      },
      onSelectionChange: (primary, all) => {
        if (!this.applying) {
          this.selection = primary?.anchor ?? primary?.id ?? null;
        }
        options.onSelectionChange?.(primary, all);
      },
      onThemeChange: (theme) => this.settings({ "mindmap-theme": theme }),
      onStructureChange: (structure) => this.settings({ "mindmap-structure": structure }),
      onEdgeChange: (edge) =>
        this.settings({
          "mindmap-edge": edge.shape ?? null,
          "mindmap-edge-dash": edge.dashed === undefined ? null : String(edge.dashed),
          "mindmap-edge-corner": edge.sharp === undefined ? null : edge.sharp ? "sharp" : "round",
        }),
      onToggleMiniMap: () => {
        if (this.minimap) {
          this.minimap.destroy();
          this.minimap = null;
        } else {
          this.minimap = new MiniMap(
            container,
            (point) => {
              const view = this.canvas.getViewState();
              this.canvas.setViewState({
                ...view,
                tx: (view.cw ?? 0) / 2 - point.x * view.k,
                ty: (view.ch ?? 0) / 2 - point.y * view.k,
              });
            },
            "缩略图",
          );
          this.refreshMinimap();
        }
      },
      miniMapOpen: () => !!this.minimap,
      onRender: () => {
        options.onRender?.();
        this.refreshMinimap();
      },
      onViewChange: (state) => {
        options.onViewChange?.(state);
        this.minimap?.updateViewport(state);
      },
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
      contentSourcePath: (node) => {
        const attrs = node.documentData?.attrs;
        return attrs?.entryKind === FolderEntryKind.Folder
          ? folderSidecarPath(attrs.path!, attrs.path!.split("/").pop() || "Vault")
          : attrs?.path;
      },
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
  private settings(values: Record<string, string | null>): void {
    const document = this.canvas.getDoc();
    if (!document) {
      return;
    }
    for (const [key, value] of Object.entries(values)) {
      document.frontmatter = setFrontmatterValue(document.frontmatter, key, value);
    }
    void this.changed(document);
  }
  private refreshMinimap(): void {
    const scene = this.canvas?.getSceneLayout();
    if (scene) {
      this.minimap?.updateScene(scene);
      this.minimap?.updateViewport(this.canvas.getViewState());
    }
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
    if (!source || this.canvas.isCreatingNode()) {
      return;
    }
    const selection = this.selection ?? this.canvas.getPrimary()?.anchor;
    const document = documentToCanvas(structuredClone(source), this.hiddenVisible);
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
    this.applying = true;
    this.canvas.setDoc(document, false);
    const structure = frontmatterValue(document.frontmatter, "mindmap-structure");
    const theme = frontmatterValue(document.frontmatter, "mindmap-theme");
    this.canvas.setStructure(isStructure(structure) ? structure : this.defaults.structure);
    this.canvas.setTheme(isThemeId(theme) ? theme : this.defaults.theme);
    this.canvas.setEdge(edgeFromFrontmatter((key) => frontmatterValue(document.frontmatter, key)));
    const selected = selection && ids.get(selection);
    if (selected) {
      this.canvas.select(selected);
      this.canvas.ensureVisible(selected);
    }
    this.applying = false;
  }
  private async prepareBody(node: MindNode): Promise<void> {
    const attrs = node.documentData?.attrs;
    if (!attrs || attrs.entryKind === FolderEntryKind.Folder) {
      return;
    }
    this.contentPath = attrs.path;
    const body = await this.editor.readBody(attrs.id!);
    this.bodies.set(attrs.id!, body);
    node.body = normalizeNote(body, true);
  }
  private changed(document: MindDoc): Promise<void> {
    walkMap(document.root, (node) => {
      node.anchor ??= node.id;
    });
    const candidate = documentFromCanvas(document);
    const baseline = this.baseline;
    return this.enqueue(async () => {
      try {
        for (const node of folderNodes(candidate)) {
          const id = node.data.attrs.id;
          const savedBody = id ? this.bodies.get(id) : undefined;
          if (id && savedBody !== undefined) {
            const content = unescapeNote(node.data.source.body ?? "");
            if (content !== savedBody) {
              await this.editor.updateBody(id, content, savedBody);
              this.bodies.set(id, content);
            }
          }
          // 正文是真实文件的内容，不复制到目录伴生 Markdown。
          if (node.data.attrs.entryKind !== FolderEntryKind.Folder) {
            delete node.data.source.body;
          }
        }
        await this.editor.submit(candidate, baseline);
      } catch (error) {
        this.notice(String(error));
        this.show();
      }
    });
  }
  destroy(): void {
    this.release();
    this.minimap?.destroy();
    this.canvas.destroy();
  }
}
