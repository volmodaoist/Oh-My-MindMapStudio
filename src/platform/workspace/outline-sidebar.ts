import { ItemView, type Plugin, type WorkspaceItem, type WorkspaceLeaf } from "obsidian";
export interface SidebarOutlineSource {
  key: object;
  mount(container: HTMLElement): () => void;
  refresh(): void;
}
interface Mounted {
  key: object;
  leaf: WorkspaceLeaf;
  host: HTMLElement;
  release(): void;
}
const TYPE = "mindmap-studio-outline";

function belongsTo(leaf: WorkspaceLeaf, root: WorkspaceItem): boolean {
  const seen = new Set<WorkspaceItem>();
  let item: WorkspaceItem | undefined = leaf;
  while (item && !seen.has(item)) {
    if (item === root) {
      return true;
    }
    seen.add(item);
    item = item.parent;
  }
  return false;
}
class OutlineView extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private label: () => string,
  ) {
    super(leaf);
    this.navigation = false;
  }
  getViewType(): string {
    return TYPE;
  }
  getDisplayText(): string {
    return this.label();
  }
  getIcon(): string {
    return "list-tree";
  }
}

/** Borrow only the current window's Outline content. Its ViewState, renderer and children remain intact. */
export class OutlineSidebar {
  private mounted: Mounted | null = null;
  private fallback: WorkspaceLeaf | null = null;
  private pending: Promise<void> | null = null;
  private disposed = false;
  constructor(
    private plugin: Plugin,
    private sourceFor: (leaf: WorkspaceLeaf) => SidebarOutlineSource | null,
    label: () => string,
  ) {
    plugin.registerView(TYPE, (leaf) => new OutlineView(leaf, label));
    const workspace = plugin.app.workspace;
    plugin.registerEvent(workspace.on("active-leaf-change", () => this.refresh()));
    plugin.registerEvent(workspace.on("layout-change", () => this.refresh()));
    plugin.register(() => {
      this.disposed = true;
      this.release();
      this.closeFallback();
    });
    workspace.onLayoutReady(() => this.refresh());
  }
  refresh(): void {
    if (this.disposed) {
      return;
    }
    const workspace = this.plugin.app.workspace;
    const recent = workspace.getMostRecentLeaf(workspace.rootSplit);
    const source = recent ? this.sourceFor(recent) : null;
    if (!source || workspace.rightSplit.collapsed) {
      this.release();
      if (!source) {
        this.closeFallback();
      }
      return;
    }
    const outline = workspace
      .getLeavesOfType("outline")
      .find(
        (leaf) =>
          belongsTo(leaf, workspace.rightSplit) &&
          leaf.view instanceof ItemView &&
          leaf.view.containerEl.ownerDocument === recent!.view.containerEl.ownerDocument,
      );
    const leaf = outline ?? this.fallback;
    if (!leaf || !(leaf.view instanceof ItemView)) {
      this.release();
      this.ensureFallback();
      return;
    }
    if (
      this.mounted?.key === source.key &&
      this.mounted.leaf === leaf &&
      this.mounted.host.parentElement === leaf.view.contentEl
    ) {
      source.refresh();
      return;
    }
    this.release();
    const host = leaf.view.contentEl.createDiv("mm-sidebar-outline");
    leaf.view.contentEl.addClass("mm-sidebar-outline-content");
    this.mounted = { key: source.key, leaf, host, release: source.mount(host) };
    if (outline) {
      this.closeFallback();
    }
  }
  private ensureFallback(): void {
    if (this.pending || this.disposed) {
      return;
    }
    this.pending = this.plugin.app.workspace
      .ensureSideLeaf(TYPE, "right", { active: false, reveal: false })
      .then((leaf) => {
        this.fallback = leaf;
        if (this.disposed) {
          this.closeFallback();
        }
      })
      .catch((error) => console.error("mindmap-studio: outline sidebar", error))
      .finally(() => {
        this.pending = null;
        if (!this.disposed && this.fallback) {
          this.refresh();
        }
      });
  }
  private release(): void {
    const mounted = this.mounted;
    this.mounted = null;
    if (!mounted) {
      return;
    }
    mounted.release();
    mounted.host.remove();
    if (mounted.leaf.view instanceof ItemView) {
      mounted.leaf.view.contentEl.removeClass("mm-sidebar-outline-content");
    }
  }
  private closeFallback(): void {
    const leaf = this.fallback;
    this.fallback = null;
    if (leaf?.view.getViewType() === TYPE) {
      leaf.detach();
    }
  }
}
