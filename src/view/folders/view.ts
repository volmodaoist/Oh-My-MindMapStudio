import {
  Component,
  ItemView,
  Notice,
  TFile,
  TFolder,
  type OpenViewState,
  type TAbstractFile,
  type ViewStateResult,
  type WorkspaceLeaf,
} from "obsidian";
import { FolderEntryKind, renamedPath } from "@/src/domain/folders";
import type { FolderEditor, FolderWorkspace } from "@/src/services/folders";
import { type CanvasHost, type CanvasOptions, type MenuEntry } from "@/src/view/canvas";
import type { MindNode } from "@/src/domain/mindmap/nodes";
import { LayoutKind } from "@/src/domain/mindmap/nodes";
import { FolderCanvasController } from "./controller";
import { OutlinePanel } from "@/src/view/outline";
import type { SidebarOutlineSource } from "@/src/infrastructure/obsidian/outline-sidebar";
import { t } from "@/src/shared/i18n";

export const FOLDER_VIEW_TYPE = "mindmap-studio-folder";
/** 薄宿主外壳：状态、导航和 Vault 监听；编辑和保存交由共享控制器/服务。 */
export class FolderMindMapView extends ItemView {
  private path = "/";
  private controller: FolderCanvasController | null = null;
  private editor: FolderEditor | null = null;
  private generation = 0;
  private timer = 0;
  private outline: OutlinePanel | null = null;
  constructor(
    leaf: WorkspaceLeaf,
    private workspace: FolderWorkspace,
    private host: (component: Component, sourcePath: () => string) => CanvasHost,
    private preferences: () => Partial<CanvasOptions> & Pick<CanvasOptions, "theme">,
    private editorFor: (path: string) => FolderEditor,
  ) {
    super(leaf);
  }
  getViewType(): string {
    return FOLDER_VIEW_TYPE;
  }
  getDisplayText(): string {
    return this.path === "/" ? this.app.vault.getName() : this.path.split("/").pop()!;
  }
  getIcon(): string {
    return "folder-tree";
  }
  getState(): Record<string, unknown> {
    return { path: this.path };
  }
  async setState(state: { path?: string }, result: ViewStateResult): Promise<void> {
    this.path = state.path ?? "/";
    await super.setState(state, result);
    await this.mount();
  }
  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.register(this.workspace.subscribe(() => this.schedule()));
    this.registerDomEvent(this.containerEl.win, "focus", () => this.schedule());
    this.registerEvent(this.app.vault.on("create", () => this.schedule()));
    this.registerEvent(this.app.vault.on("delete", () => this.schedule()));
    this.registerEvent(this.app.vault.on("modify", () => this.schedule()));
    this.registerEvent(
      this.app.vault.on("rename", (entry, old) => {
        this.path = renamedPath(this.path, old, entry.path);
        void this.editor
          ?.renamed(old, entry.path)
          .then(() => this.schedule())
          .catch((error) => new Notice(String(error)));
      }),
    );
    this.registerEvent(this.app.metadataCache.on("resolved", () => this.schedule()));
    await this.mount();
  }
  async onClose(): Promise<void> {
    this.generation++;
    window.clearTimeout(this.timer);
    this.controller?.destroy();
    this.controller = null;
  }
  private schedule(): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      void this.editor?.refresh().catch((error) => new Notice(String(error)));
    }, 100);
  }
  private async mount(): Promise<void> {
    const generation = ++this.generation;
    try {
      const editor = this.editorFor(this.path);
      await editor.refresh();
      if (generation !== this.generation) {
        return;
      }
      this.controller?.destroy();
      this.contentEl.empty();
      this.editor = editor;
      this.controller = new FolderCanvasController(
        this.contentEl.createDiv({ cls: "mm-canvas-host" }),
        editor,
        {
          ...this.preferences(),
          editable: true,
          structure: LayoutKind.Mindmap,
          host: this.host(this, () => this.controller?.contentPath ?? this.path),
          onCopyReference: (node) => this.copy(node),
          onPasteReference: (text, node) => this.paste(text, node),
          onNodeClick: (node, event) => this.handleNodeClick(node, event),
          additionalNodeMenu: (node) => this.menu(node),
          onRender: () => this.outline?.refresh(),
        },
      );
    } catch (error) {
      new Notice(String(error));
    }
  }
  outlineSource(): SidebarOutlineSource | null {
    const canvas = this.controller?.canvas;
    if (!canvas) {
      return null;
    }
    return {
      key: canvas,
      mount: (container) => {
        const panel = new OutlinePanel(container, canvas, () => {});
        this.outline = panel;
        return () => {
          panel.destroy();
          if (this.outline === panel) {
            this.outline = null;
          }
        };
      },
      refresh: () => this.outline?.refresh(),
    };
  }
  private async copy(node: MindNode): Promise<void> {
    const attrs = node.documentData?.attrs;
    if (!attrs?.path || attrs.entryKind === FolderEntryKind.Folder) {
      new Notice(t("folders.selectFile"));
      return;
    }
    try {
      await navigator.clipboard.writeText(`[[${attrs.path}]]`);
      new Notice(t("notice.copied", { link: attrs.path }));
    } catch {
      new Notice(t("notice.copyFailed"));
    }
  }
  private paste(text: string, node: MindNode | null): boolean {
    const match = /^\[\[([^|\]#]+)(?:[|#][^\]]*)?\]\]$/.exec(text.trim());
    const attrs = node?.documentData?.attrs;
    const folder =
      attrs?.entryKind === FolderEntryKind.Folder
        ? attrs.path!
        : (node?.parent?.documentData?.attrs.path ?? this.path);
    const target =
      match &&
      (this.app.vault.getAbstractFileByPath(match[1]) ??
        this.app.metadataCache.getFirstLinkpathDest(match[1], ""));
    if (!(target instanceof TFile)) {
      new Notice(t("folders.pasteFileLink"));
      return false;
    }
    void this.workspace
      .add(folder, target.path)
      .then(() => this.editor?.refresh())
      .catch((error) => new Notice(String(error)));
    return true;
  }
  private nodeTarget(node: MindNode): TAbstractFile | null {
    const path = node.documentData?.attrs.path;
    return path ? this.app.vault.getAbstractFileByPath(path) : null;
  }
  private handleNodeClick(node: MindNode, event: PointerEvent): boolean {
    if (!event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
      return false;
    }
    const target = this.nodeTarget(node);
    if (!(target instanceof TFile)) {
      return false;
    }
    this.openFile(target, { active: true });
    return true;
  }
  private openFile(file: TFile, state?: OpenViewState): void {
    void this.app.workspace
      .getLeaf(true)
      .openFile(file, state)
      .catch((error) => new Notice(String(error)));
  }
  private async openNode(node: MindNode): Promise<void> {
    const target = this.nodeTarget(node);
    if (target instanceof TFile) {
      this.openFile(target);
    } else if (target instanceof TFolder) {
      this.path = target.path;
      await this.mount();
    }
  }
  private menu(node: MindNode): MenuEntry[] {
    return [{ title: t("folders.open"), icon: "folder-open", run: () => void this.openNode(node) }];
  }
}
