import {
  Component,
  ItemView,
  Notice,
  TFile,
  TFolder,
  type ViewStateResult,
  type WorkspaceLeaf,
} from "obsidian";
import {
  FolderEntryKind,
  moveDestination,
  renamedPath,
  type FolderEntry,
} from "@/src/domain/folders";
import { FolderWorkspace } from "@/src/services/folders";
import { folderEntries } from "@/src/platform/files/folder-map";
import {
  MindMapCanvas,
  type CanvasHost,
  type CanvasOptions,
  type MenuEntry,
} from "@/src/features/canvas";
import type { MindDoc, MindNode } from "@/src/engine/nodes";
import { LayoutKind } from "@/src/engine/nodes";
import { folderProjection } from "./projection";
import { t } from "@/src/core/i18n";

export const FOLDER_VIEW_TYPE = "mindmap-studio-folder";
/** 目录视图协调真实文件操作；画布只提交结构意图，不拥有文件写入能力。 */
export class FolderMindMapView extends ItemView {
  private path = "/";
  private canvas: MindMapCanvas | null = null;
  private entries = new Map<string, FolderEntry>();
  private generation = 0;
  private timer = 0;
  private writing = false;
  constructor(
    leaf: WorkspaceLeaf,
    private workspace: FolderWorkspace,
    private host: (component: Component) => CanvasHost,
    private preferences: () => Partial<CanvasOptions> & Pick<CanvasOptions, "theme">,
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
    await this.refresh();
  }
  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.canvas = new MindMapCanvas(this.contentEl.createDiv({ cls: "mm-canvas-host" }), {
      ...this.preferences(),
      editable: false,
      movable: true,
      structure: LayoutKind.Mindmap,
      host: this.host(this),
      onChange: (doc) => void this.changed(doc),
      acceptsDropTarget: (node) => this.entries.get(node.id)?.kind === FolderEntryKind.Folder,
      onCopyReference: (node) => this.copy(node),
      onPasteReference: (text, node) => this.paste(text, node),
      onNodeActivate: (node) => void this.openNode(node),
      nodeMenu: (node) => this.menu(node),
    });
    this.addAction("link", t("menu.copyNodeLink"), () => {
      const node = this.canvas?.getPrimary();
      if (node) {
        void this.copy(node);
      }
    });
    this.addAction(
      "clipboard-paste",
      t("folders.pasteShortcut"),
      () => void this.canvas?.pasteFromClipboard(),
    );
    this.register(this.workspace.subscribe(() => this.schedule()));
    this.registerDomEvent(this.containerEl.win, "focus", () => this.schedule());
    this.registerEvent(this.app.vault.on("create", () => this.schedule()));
    this.registerEvent(this.app.vault.on("delete", () => this.schedule()));
    this.registerEvent(
      this.app.vault.on("rename", (entry, old) => {
        this.path = renamedPath(this.path, old, entry.path);
        this.schedule();
      }),
    );
    this.registerEvent(this.app.metadataCache.on("changed", () => this.schedule()));
    this.registerEvent(this.app.metadataCache.on("resolved", () => this.schedule()));
    await this.refresh();
  }
  async onClose(): Promise<void> {
    this.generation++;
    window.clearTimeout(this.timer);
    this.canvas?.destroy();
    this.canvas = null;
  }
  private schedule(): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.refresh(), 100);
  }
  private async refresh(): Promise<void> {
    const canvas = this.canvas;
    if (!canvas) {
      return;
    }
    const generation = ++this.generation;
    try {
      const snapshot = await folderEntries(this.app, this.path, this.workspace);
      if (canvas !== this.canvas || generation !== this.generation) {
        return;
      }
      const folds = new Map(
        this.entries.size
          ? this.collect(canvas.getDoc()).map((node) => [node.id, node.folded])
          : [],
      );
      this.entries = new Map(snapshot.entries.map((entry) => [entry.id, entry]));
      const doc = folderProjection(snapshot.entries, snapshot.links);
      for (const node of this.collect(doc)) {
        node.folded = folds.get(node.id) ?? false;
      }
      canvas.setDoc(doc);
    } catch (error) {
      new Notice(String(error));
    }
  }
  private collect(doc: MindDoc | null): MindNode[] {
    const out: MindNode[] = [];
    const visit = (node: MindNode): void => {
      out.push(node);
      node.children.forEach(visit);
    };
    if (doc) {
      visit(doc.root);
    }
    return out;
  }
  private async changed(doc: MindDoc): Promise<void> {
    if (this.writing) {
      return;
    }
    const moves = this.collect(doc).filter((node) => {
      const old = this.entries.get(node.id);
      return old && old.parent !== (node.parent?.id ?? null);
    });
    if (!moves.length) {
      return;
    }
    this.writing = true;
    let selection = this.canvas?.getPrimary()?.id;
    try {
      await this.workspace.read();
      const plans = moves.map((node) => {
        const entry = this.entries.get(node.id)!;
        const parent = node.parent && this.entries.get(node.parent.id);
        if (!parent || parent.kind !== FolderEntryKind.Folder) {
          throw new Error(t("folders.folderTarget"));
        }
        return {
          entry,
          folder: parent.path,
          destination:
            entry.kind === FolderEntryKind.Shortcut
              ? null
              : moveDestination(
                  entry.path,
                  parent.path,
                  (path) => !!this.app.vault.getAbstractFileByPath(path),
                ),
        };
      });
      const targets = plans.filter((plan) => plan.destination).map((plan) => plan.destination);
      if (new Set(targets).size !== targets.length) {
        throw new Error(t("folders.duplicateTarget"));
      }
      for (const plan of plans) {
        if (plan.entry.kind === FolderEntryKind.Shortcut) {
          await this.workspace.moveShortcut(plan.entry.id.slice("shortcut:".length), plan.folder);
        } else if (plan.destination !== plan.entry.path) {
          const file = this.app.vault.getAbstractFileByPath(plan.entry.path);
          if (!file) {
            throw new Error(t("folders.missing"));
          }
          await this.app.fileManager.renameFile(file, plan.destination!);
          await this.workspace.renamed(plan.entry.path, plan.destination!);
          if (selection) {
            selection = renamedPath(selection, plan.entry.path, plan.destination!);
          }
        }
      }
    } catch (error) {
      new Notice(String(error));
    } finally {
      this.writing = false;
      await this.refresh();
      const node = this.collect(this.canvas?.getDoc() ?? null).find(
        (node) => node.id === selection,
      );
      if (node) {
        this.canvas?.select(node);
      }
    }
  }
  private async copy(node: MindNode): Promise<void> {
    const entry = this.entries.get(node.id);
    if (!entry || entry.kind === FolderEntryKind.Folder) {
      new Notice(t("folders.selectFile"));
      return;
    }
    try {
      await navigator.clipboard.writeText(`[[${entry.path}]]`);
      new Notice(t("notice.copied", { link: entry.path }));
    } catch {
      new Notice(t("notice.copyFailed"));
    }
  }
  private paste(text: string, node: MindNode | null): boolean {
    const match = /^\[\[([^|\]#]+)(?:[|#][^\]]*)?\]\]$/.exec(text.trim());
    const selected = node && this.entries.get(node.id);
    const folder =
      selected?.kind === FolderEntryKind.Folder ? selected.path : (selected?.parent ?? this.path);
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
      .then(() => this.refresh())
      .catch((error) => new Notice(String(error)));
    return true;
  }
  private async openNode(node: MindNode): Promise<void> {
    const entry = this.entries.get(node.id);
    const target = entry && this.app.vault.getAbstractFileByPath(entry.path);
    if (target instanceof TFile) {
      await this.app.workspace.getLeaf(true).openFile(target);
    } else if (target instanceof TFolder) {
      this.path = target.path;
      this.canvas?.resetView();
      await this.refresh();
    } else {
      new Notice(t("folders.missing"));
    }
  }
  private menu(node: MindNode): MenuEntry[] {
    const entry = this.entries.get(node.id);
    const items: MenuEntry[] = [
      { title: t("folders.open"), icon: "folder-open", run: () => void this.openNode(node) },
      {
        title: t("menu.copyNodeLink"),
        icon: "link",
        disabled: entry?.kind === FolderEntryKind.Folder,
        run: () => void this.copy(node),
      },
      {
        title: t("folders.pasteShortcut"),
        icon: "clipboard-paste",
        run: () => void this.canvas?.pasteFromClipboard(),
      },
    ];
    if (entry?.kind === FolderEntryKind.Shortcut) {
      items.push({
        title: t("folders.removeShortcut"),
        icon: "unlink",
        run: () =>
          void this.workspace
            .remove(entry.id.slice("shortcut:".length))
            .then(() => this.refresh())
            .catch((error) => new Notice(String(error))),
      });
    }
    return items;
  }
}
