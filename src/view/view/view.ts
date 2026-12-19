import { DocumentEditMode, documentEditMode } from "@/src/domain/document";
import { InlineFormatKind } from "@/src/domain/content";
import { MarkdownMode } from "@/src/infrastructure/obsidian";
import { FocusMode } from "@/src/view/canvas";
import { CardKind } from "@/src/domain/review";
import { ReviewStage } from "@/src/domain/review";
import { AsideAction } from "@/src/domain/review";

import { MiniMap } from "@/src/view/components/minimap";
import type { SidebarOutlineSource } from "@/src/infrastructure/obsidian";
import { DocumentSession, type DocumentChange } from "@/src/services/document";
import {
  HoverPopover,
  Menu,
  Notice,
  Platform,
  Scope,
  TextFileView,
  TFile,
  WorkspaceLeaf,
} from "obsidian";
import { mergeLayout, TOOLBAR_DEFAULT } from "@/src/view/components/toolbar";
import { buildSvg, svgToPdf, svgToPng } from "@/src/view/export";
import { preserveFormat } from "@/src/domain/markdown/merge";
import { under } from "@/src/domain/review/cards";
import { blankBeforeNodeTables } from "@/src/domain/table";
import { type MapReviewDriver, MindMapCanvas, NodeCommand } from "@/src/view/canvas";
import { formatInterval, type Grade } from "@/src/domain/review";
import { Session } from "@/src/domain/review";
import { deckIdOf, extractCards } from "@/src/domain/review/cards";
import { MARKDOWN_ICON, MINDMAP_ICON } from "@/src/view/components/icons";
import { type InlineFormat } from "@/src/domain/content";
import { t } from "@/src/shared/i18n";
import { OutlinePanel } from "@/src/view/outline";
import { isStructure, Structure } from "@/src/domain/mindmap/layout";
import {
  blankAfterQuotedNotes,
  frontmatterValue,
  parseMarkdown,
  matchLine,
  pathAtLine,
  serializeMarkdown,
  setFrontmatterValue,
  strippedMarkerRenames,
} from "@/src/domain/markdown";
import { pathOf, walk, type MindDoc } from "@/src/domain/mindmap/nodes";
import { documentToCanvas, documentFromCanvas } from "@/src/domain/markdown/projection";
import type { EdgeOptions, ThemeId } from "@/src/view/components/themes";
import { edgeFromFrontmatter, isThemeId } from "@/src/view/components/themes";
import type { MindmapViewHost } from "./host";
import type { ExcerptTarget } from "@/src/view/pdf-excerpt";
import { indentString, ToolbarPosition } from "@/src/view/settings";
import type { SavedViewport } from "@/src/infrastructure/repositories/state";

/**
 * 脑图视图的类型名。一直用的是 "mindmap"，但 Mind Map（lynchjames）等插件也叫这个名字：
 * 它先加载时 Obsidian 不让重复登记，整个插件会加载失败（#34）。那时改用 gogoga-mindmap（main.ts 里登记时决定）
 */
export let VIEW_TYPE_MINDMAP = "mindmap-view";
export const VIEW_TYPE_MINDMAP_FALLBACK = "mindmap-studio-view";
export function useFallbackViewType(): void {
  VIEW_TYPE_MINDMAP = VIEW_TYPE_MINDMAP_FALLBACK;
}

/** 折叠着的节点路径串，比较折叠状态有没有变 */
function foldedSignature(doc: MindDoc): string {
  const out: string[] = [];
  walk(doc.root, (n) => {
    if (n.folded) {
      out.push(pathOf(n));
    }
  });
  return out.join("\n");
}

export class MindMapView extends TextFileView implements ExcerptTarget {
  /** 每次打开普通 Markdown 仅提示一次，不在自动保存或外部更新时重复提示。 */
  private temporaryNoticeFile: TFile | null = null;

  /** 页面预览（hover-link）需要宿主提供这个字段 */
  hoverPopover: HoverPopover | null = null;
  private canvas: MindMapCanvas | null = null;
  private outline: OutlinePanel | null = null;
  /** 大纲自己的折叠状态（#49），关掉再开面板还在 */
  private outlineFolded = new Set<string>();
  private minimap: MiniMap | null = null;
  private minimapOpen = false;
  private canvasHostEl: HTMLElement | null = null;
  private session: DocumentSession | null = null;
  private sessionFile: TFile | null = null;
  private unsubscribeSession: (() => void) | null = null;
  private loadEpoch = 0;
  private doc: MindDoc | null = null;

  constructor(
    leaf: WorkspaceLeaf,
    private plugin: MindmapViewHost,
  ) {
    super(leaf);
    // 文件在外部被改动时不要 Obsidian 按字符合并（两边改同一行会拼成一团），由 setViewData 按行合并、冲突时保留脑图的
    (this as unknown as { isPlaintext: boolean }).isPlaintext = false;
    // 读完文件时视图已经换了别的文件，晚到的内容不能留下（#30）
    this.guardLoads();
    // 视图激活时 ⌘F 归我们，否则会被 Obsidian 的「搜索当前文件」截走
    this.scope = new Scope(this.app.scope);
    this.scope.register(["Mod"], "f", () => {
      this.canvas?.openSearch();
      return false;
    });
    this.scope.register(["Mod"], "k", () => {
      void this.canvas?.linkSelectedToNote();
      return false;
    });
    // ⌘↵ 插入父节点（XMind 的习惯）。全局的 ⌘↵ 是「在新标签页打开链接」，按键根本到不了画布，
    // 只能在视图的 Scope 里截；用户自己把 ⌘↵ 绑给了本插件别的命令就执行那个
    this.scope.register(["Mod"], "Enter", (ev) => {
      const own = this.plugin.ownHotkeyCommand(ev);
      const commands = (
        this.app as unknown as { commands?: { executeCommandById?: (id: string) => boolean } }
      ).commands;
      if (
        own &&
        own !== `${this.plugin.manifest.id}:insert-parent` &&
        commands?.executeCommandById
      ) {
        commands.executeCommandById(own);
      } else {
        this.canvas?.handleModEnter(ev);
      }
      return false;
    });
    // ⌘B / ⌘I 是 Obsidian 编辑器「加粗 / 斜体」的默认热键，在脑图里也会被它截走（然后因为没有编辑器什么都不做），
    // 得在这里截下来自己处理；用户把这两个键绑给了本插件的命令就执行那个
    for (const [k, kind] of [
      ["b", InlineFormatKind.Bold],
      ["i", InlineFormatKind.Italic],
    ] as const) {
      this.scope.register(["Mod"], k, (ev) => {
        const own = this.plugin.ownHotkeyCommand(ev);
        const commands = (
          this.app as unknown as { commands?: { executeCommandById?: (id: string) => boolean } }
        ).commands;
        if (own && commands?.executeCommandById) {
          commands.executeCommandById(own);
        } else {
          this.canvas?.formatText({ kind });
        }
        return false;
      });
    }
  }

  linkSelectedToNote(): Promise<void> {
    return this.canvas?.linkSelectedToNote() ?? Promise.resolve();
  }

  setToolbarPosition(pos: ToolbarPosition): void {
    this.canvas?.setToolbarPosition(pos);
  }

  /** 语言切换后更新标题栏按钮提示；画布工具栏由 refreshAllBars 重建。 */
  refreshLocale(): void {
    const labels: [HTMLElement | null, string][] = [
      [this.readingAction, t("menu.openAsReading")],
      [this.markdownAction, t("menu.openAsMarkdown")],
      [this.sideAction, t("command.openPreview")],
      [this.swapAction, t("command.swapSides")],
      [this.excerptAction, t("action.stopExcerpt")],
    ];
    for (const [el, label] of labels) {
      if (el) {
        el.setAttribute("aria-label", label);
      }
    }
  }

  focusSelected(): void {
    const n = this.canvas?.getPrimary();
    if (n) {
      this.canvas?.focusOn(n);
    }
  }

  exitFocus(): void {
    this.canvas?.exitFocus();
  }

  copySelectedNodeLink(alias = false): Promise<void> {
    const n = this.canvas?.getPrimary();
    return n ? (this.canvas?.copyNodeLink(n, alias) ?? Promise.resolve()) : Promise.resolve();
  }

  async toggleOutline(): Promise<void> {
    const sidebar = this.app.workspace.rightSplit;
    if (sidebar.collapsed) {
      sidebar.expand();
    } else {
      sidebar.collapse();
    }
    this.plugin.outlineSidebar?.refresh();
  }

  outlineSource(): SidebarOutlineSource | null {
    const canvas = this.canvas;
    if (!canvas) {
      return null;
    }
    return {
      key: canvas,
      mount: (container) => {
        const panel = new OutlinePanel(container, canvas, () => void this.toggleOutline(), {
          sync: () => this.plugin.settings.outlineFoldSync,
          setSync: (on) => {
            this.plugin.settings.outlineFoldSync = on;
            void this.plugin.saveSettings();
          },
          folded: this.outlineFolded,
        });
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

  private toggleMiniMap(): void {
    this.minimapOpen = !this.minimapOpen;
    const canvas = this.canvas;
    if (this.minimapOpen && canvas && this.canvasHostEl) {
      this.minimap = new MiniMap(
        this.canvasHostEl,
        (point) => {
          const view = canvas.getViewState();
          canvas.setViewState({
            ...view,
            tx: (view.cw ?? 0) / 2 - point.x * view.k,
            ty: (view.ch ?? 0) / 2 - point.y * view.k,
          });
        },
        t("canvas.minimap"),
      );
      this.refreshMiniMap();
    } else {
      this.minimap?.destroy();
      this.minimap = null;
    }
  }

  private refreshMiniMap(): void {
    const scene = this.canvas?.getSceneLayout();
    if (scene) {
      this.minimap?.updateScene(scene);
    }
    if (this.canvas) {
      this.minimap?.updateViewport(this.canvas.getViewState());
    }
  }

  openSearch(): void {
    this.canvas?.openSearch();
  }
  fitCanvas(): void {
    this.canvas?.fit();
  }
  arrange(): void {
    this.canvas?.arrange();
  }
  splitAllLinks(): void {
    this.canvas?.splitAllLinks();
  }

  /** 折叠 / 展开选中的节点（画布里按 / 也是它） */
  toggleFoldSelected(): void {
    const n = this.canvas?.getPrimary();
    if (n?.children.length) {
      this.canvas?.toggleFold(n);
    }
  }

  private following = false;

  /** 分屏联动：Markdown 光标在第 line 行，选中对应节点（只在看不见时挪画面） */
  /** 同一篇的 Markdown 有没有显示着、联动开关现在的状态：刷新工具栏上的分屏联动按钮 */
  updateSplitSync(available: boolean): void {
    this.canvas?.setSplitSyncAvailable(available);
    this.sideAction?.toggle(!available);
    this.swapAction?.toggle(available);
  }

  followLine(text: string, line: number): void {
    if (!this.canvas) {
      return;
    }
    const path = pathAtLine(text, line, this.plugin.rootRule());
    if (path === null || path === this.canvas.getSelectedPath()) {
      return;
    }
    this.following = true;
    try {
      this.canvas.followPath(path, this.plugin.settings.followExpand);
    } finally {
      this.following = false;
    }
  }

  /** 标记的定义变了：节点开头哪些算标记要重新认，不能复用旧的节点 DOM */
  redrawAll(): void {
    this.canvas?.redrawAll();
  }

  toggleNotes(): void {
    this.canvas?.toggleNotes();
  }

  toggleCallouts(): void {
    this.canvas?.toggleCallouts();
  }

  applyLock(locked: boolean): void {
    this.canvas?.setLocked(locked);
  }

  /** state.json 被别的设备同步改过：按新的锁定、标注、备注状态更新这张图 */
  applyFileState(): void {
    const path = this.file?.path;
    const c = this.canvas;
    if (!path || !c) {
      return;
    }
    if (c.isLocked() !== this.plugin.isLocked(path)) {
      c.setLocked(this.plugin.isLocked(path));
    }
    let redraw = false;
    if (c.isCalloutsHidden() !== this.plugin.isCalloutsHidden(path)) {
      c.setCalloutsHidden(this.plugin.isCalloutsHidden(path));
      redraw = true;
    }
    if (c.isNotesExpanded() !== this.plugin.isNotesExpanded(path)) {
      c.setNotesExpanded(this.plugin.isNotesExpanded(path));
      redraw = true;
    }
    const cards = this.plugin.getNoteCards(path);
    if (JSON.stringify(cards ?? {}) !== JSON.stringify(c.getNoteCards())) {
      c.setNoteCards(cards);
      redraw = true;
    }
    if (redraw) {
      c.render();
    }
  }

  toggleLock(): void {
    if (!this.canvas || !this.file) {
      return;
    }
    this.canvas.setLocked(!this.canvas.isLocked());
    this.plugin.setLocked(this.file.path, this.canvas.isLocked());
  }

  // ---------- 禅模式（#43）：画布藏自己的工具栏，这里收起 Obsidian 的侧栏、标签栏、状态栏 ----------

  private zenUndo: (() => void) | null = null;

  toggleZen(): void {
    this.canvas?.setZen(!this.canvas.isZen());
  }

  private zenChrome(on: boolean): void {
    this.zenUndo?.();
    this.zenUndo = null;
    if (!on) {
      return;
    }
    this.containerEl.addClass("gg-mm-zen");
    const undo: (() => void)[] = [() => this.containerEl.removeClass("gg-mm-zen")];
    // 手机上侧栏本来就是抽屉，底部导航栏也别藏（藏了不好回来），只藏插件自己的
    if (this.plugin.settings.zenHideObsidian && !Platform.isMobile) {
      const ws = this.app.workspace;
      const left = !ws.leftSplit.collapsed;
      const right = !ws.rightSplit.collapsed;
      if (left) {
        ws.leftSplit.collapse();
      }
      if (right) {
        ws.rightSplit.collapse();
      }
      document.body.addClass("gg-mm-zen-app");
      undo.push(() => {
        document.body.removeClass("gg-mm-zen-app");
        if (left) {
          ws.leftSplit.expand();
        }
        if (right) {
          ws.rightSplit.expand();
        }
      });
    }
    // 切到别的标签页（快捷键、命令）：标签栏这些是全局藏的，先退出禅模式
    const ref = this.app.workspace.on("active-leaf-change", (leaf) => {
      if (leaf && leaf !== this.leaf) {
        this.canvas?.setZen(false);
      }
    });
    undo.push(() => this.app.workspace.offref(ref));
    this.zenUndo = () => undo.reverse().forEach((f) => f());
  }

  toggleRecite(): void {
    this.canvas?.setRecite(!this.canvas.isRecite());
  }

  // ---------- PDF 自动摘录（见 pdf-excerpt.ts） ----------

  private excerptAction: HTMLElement | null = null;

  pasteExcerpt(text: string): boolean {
    return this.canvas?.pasteText(text, false) ?? false;
  }

  isAlive(): boolean {
    return !!this.canvas && this.containerEl.isConnected;
  }

  private readingAction: HTMLElement | null = null;
  private markdownAction: HTMLElement | null = null;
  private sideAction: HTMLElement | null = null;
  private swapAction: HTMLElement | null = null;

  /** 摘录开着时标题栏多一个高亮的按钮，点它关掉 */
  setExcerpting(on: boolean): void {
    this.excerptAction?.remove();
    this.excerptAction = null;
    if (!on) {
      return;
    }
    this.excerptAction = this.addAction("file-input", t("action.stopExcerpt"), () =>
      this.plugin.pdfExcerpt.toggle(this),
    );
    this.excerptAction.addClass("is-active", "mm-excerpt-action");
  }

  fitSelectedBranch(): void {
    const n = this.canvas?.getPrimary();
    if (n) {
      this.canvas?.fitBranch(n);
    }
  }

  formatText(fmt: InlineFormat): void {
    this.canvas?.formatText(fmt);
  }

  formatColor(kind: InlineFormatKind.Color | InlineFormatKind.Bg, index: number): void {
    this.canvas?.formatColor(kind, index);
  }

  toggleBoxOnSelected(): void {
    this.canvas?.toggleBoxOnSelected();
  }

  toggleSummaryOnSelected(): void {
    this.canvas?.toggleSummaryOnSelected();
  }

  toggleNumberingOnSelected(): void {
    this.canvas?.toggleNumbering();
  }

  runNodeCommand(cmd: NodeCommand): void {
    this.canvas?.runNodeCommand(cmd);
  }

  /** 自定义主题改了之后重画（主题 id 不变，样式和行为可能变了） */
  refreshTheme(): void {
    const c = this.canvas;
    if (c) {
      c.setTheme(c.getTheme());
    }
  }

  setFoldLevel(level: number | null): void {
    this.canvas?.setFoldLevel(level);
  }

  /** 和数字键一样：从选中的节点往下算 */
  showLevelFromSelected(level: number): void {
    this.canvas?.setFoldLevel(level, this.canvas.getPrimary());
  }

  getViewType(): string {
    return VIEW_TYPE_MINDMAP;
  }

  getDisplayText(): string {
    return this.file?.basename ?? t("view.displayText");
  }

  getIcon(): string {
    return MINDMAP_ICON;
  }

  async onOpen(): Promise<void> {
    this.unsubReview = this.plugin.review.onChange(() => void this.refreshReview());
    this.contentEl.addClass("mm-view-content");
    // 标题栏右边和 Markdown 视图对齐（群友反馈：切换按钮在两个视图里位置不一样，总点错）：
    // Markdown 视图是「切到脑图 · 📖 阅读 · ⋯」，这里是「切到 Markdown · 📖 阅读 · ⋯」，切换按钮在同一个位置。
    // 先加的在右边：📖 先加（切到 Markdown 的阅读模式），切换按钮在它左边
    const reading = this.addAction("book-open", t("menu.openAsReading"), () => {
      if (this.file) {
        void this.plugin.openAsMarkdown(this.file, this.leaf, MarkdownMode.Preview);
      }
    });
    reading.addClass("mm-reading-action");
    this.readingAction = reading;
    const markdown = this.addAction(MARKDOWN_ICON, t("menu.openAsMarkdown"), () => {
      if (this.file) {
        void this.plugin.openAsMarkdown(this.file, this.leaf);
      }
    });
    markdown.addClass("mm-view-switch");
    this.markdownAction = markdown;
    // 分屏对照：左边 Markdown、右边脑图。旁边已经开着这篇的 Markdown 时藏起来（见 updateSplitSync）
    this.sideAction = this.addAction("columns-2", t("command.openPreview"), () => {
      if (this.file) {
        void this.plugin.openSideBySide(this.file, this.leaf);
      }
    });
    this.sideAction.addClass("mm-side-action");
    // 分屏对照着的时候：左右互换（群里反馈），没对照时藏起来
    this.swapAction = this.addAction(
      "arrow-left-right",
      t("command.swapSides"),
      () => void this.plugin.swapSides(this.leaf),
    );
    this.swapAction.addClass("mm-swap-action");
    this.swapAction.hide();
    const host = this.contentEl.createDiv({ cls: "mm-canvas-host" });
    this.canvasHostEl = host;
    this.canvas = new MindMapCanvas(host, {
      structure: this.plugin.settings.defaultStructure,
      theme: this.plugin.settings.defaultTheme,
      editable: true,
      preserveOrderOnSideChange: () =>
        !!this.file && documentEditMode(this.file.path) === DocumentEditMode.ContentOnly,
      host: this.plugin.canvasHost(() => this.file?.path ?? "", this, this),
      onChange: (doc) => this.onDocChange(doc),
      onUndo: () => this.undo(),
      onRedo: () => this.redo(),
      onStructureChange: (s) => this.persistStructure(s),
      onThemeChange: (t) => this.persistTheme(t),
      onEdgeChange: (e) => this.persistEdge(e),
      onRender: () => {
        this.outline?.refresh();
        this.refreshMiniMap();
        this.plugin.outlineSidebar?.refresh();
      },
      onSelectionChange: (primary) => {
        this.outline?.syncSelection(primary);
        this.rememberViewportSoon();
        // 跟着 Markdown 光标选中的，不再推回去
        if (!this.following) {
          this.plugin.syncMarkdownToMap(this);
        }
      },
      initialView: () => this.plugin.settings.openView,
      onViewChange: () => {
        this.rememberViewportSoon();
        if (this.canvas) {
          this.minimap?.updateViewport(this.canvas.getViewState());
        }
      },
      onRevealInMarkdown: () => {
        if (this.file) {
          void this.plugin.openAsMarkdown(this.file, this.leaf);
        }
      },
      review: {
        due: () => this.reviewDue,
        dueIn: (path) => (this.reviewDue?.paths ?? []).filter((p) => under(p, path)).length,
        // 工具栏「复习 N」、右键「复习这个分支」：在脑图里原地复习
        study: (branch) => void this.startMapReview(branch),
        changed: () => this.plugin.review.changed(),
        dots: () => this.plugin.settings.reviewDueDots,
        previousDeck: () => (this.file ? this.plugin.review.previousDeck(this.file.path) : null),
        suspended: (rv) => !!this.file && this.plugin.reviewSuspended(this.file, rv),
        unsuspend: (rv) => {
          if (this.file) {
            void this.plugin.reviewUnsuspend(this.file, rv);
          }
        },
      },
      onToggleMiniMap: () => this.toggleMiniMap(),
      miniMapOpen: () => this.minimapOpen,
      onZen: (on) => this.zenChrome(on),
      onSideBySide: () => {
        if (this.file) {
          void this.plugin.openSideBySide(this.file, this.leaf);
        }
      },
      showHidden: () => this.plugin.showHidden,
      onToggleHidden: () => this.plugin.toggleShowHidden(),
      onLockChange: (locked) => {
        if (this.file) {
          this.plugin.setLocked(this.file.path, locked);
        }
      },
      splitSync: {
        on: () => this.plugin.settings.syncSplit,
        toggle: () => void this.plugin.setSyncSplit(!this.plugin.settings.syncSplit),
      },
      ...this.plugin.canvasPreferences(),
      quickSettings: () => this.plugin.quickSettings(),
      toolbarLayout: () => mergeLayout(this.plugin.settings.toolbarLayout, TOOLBAR_DEFAULT),
      calloutsHidden: () => this.plugin.isCalloutsHidden(this.file?.path ?? ""),
      onCalloutsHiddenChange: (hidden) => {
        if (this.file) {
          this.plugin.setCalloutsHidden(this.file.path, hidden);
        }
      },
      notesExpanded: () => this.plugin.isNotesExpanded(this.file?.path ?? ""),
      onNotesExpandedChange: (expanded) => {
        if (this.file) {
          this.plugin.setNotesExpanded(this.file.path, expanded);
        }
      },
      onNoteCardsChange: (cards) => {
        if (this.file) {
          this.plugin.setNoteCards(this.file.path, cards);
        }
      },
      ownsHotkey: (ev) => this.plugin.isOwnHotkey(ev),
      onToolbarPositionChange: (pos) => {
        this.plugin.settings.toolbarPosition = pos;
        void this.plugin.saveSettings();
        this.plugin.applyToolbarPosition(this);
      },
    });
    this.plugin.outlineSidebar?.refresh();
  }

  getSelectedPath(): string | null {
    return this.canvas?.getSelectedPath() ?? null;
  }

  /** 链接带过来的 #^块id / #标题（Obsidian 打开 [[笔记#…]] 时传进来）：内容还没读进来就先记着 */
  private pendingSubpath: string | null = null;

  setEphemeralState(state: unknown): void {
    super.setEphemeralState(state);
    const st = state as { subpath?: unknown; line?: unknown } | null;
    const sub = st?.subpath;
    if (typeof sub === "string" && sub.replace(/^#/, "")) {
      if (this.doc && this.canvas) {
        this.canvas.revealSubpath(sub);
      } else {
        this.pendingSubpath = sub;
      }
      return;
    }
    // 按行号跳过来的（PDF++ 点标注回到笔记里引用它的那一行、反向链接）：选中这一行所在的节点
    // 全局搜索、反向链接里的「未链接提及」不带行号，带的是 match：当时的全文 + 匹配的字符位置，换算成行号（用户反馈：点搜索结果定位不到节点）
    const line = typeof st?.line === "number" && st.line >= 0 ? st.line : matchLine(state);
    if (line !== null) {
      if (this.doc && this.canvas) {
        this.revealLine(line);
      } else {
        this.pendingLine = line;
      }
    }
  }

  private pendingLine: number | null = null;

  private revealLine(line: number): boolean {
    const path = pathAtLine(this.data, line, this.plugin.rootRule());
    return path !== null && !!this.canvas?.revealPathFlash(path);
  }

  /** 选中路径对应的节点并移到中间（从 Markdown 切回来时）；steady：节点在眼前就不动视口 */
  revealPath(path: string, steady = false): void {
    this.canvas?.revealPath(path, steady);
  }

  /** 选中的节点，没选中就是画面中间的那个 */
  getFocusPath(): string | null {
    return this.canvas?.getFocusPath() ?? null;
  }

  private viewportTimer: number | null = null;
  /** 平移、缩放、选中变了就记下来（攒 300ms），下次打开这个文件时恢复 */
  private rememberViewportSoon(): void {
    if (this.viewportTimer !== null) {
      window.clearTimeout(this.viewportTimer);
    }
    this.viewportTimer = window.setTimeout(() => this.rememberViewportNow(), 300);
  }

  rememberViewportNow(): void {
    if (this.viewportTimer !== null) {
      window.clearTimeout(this.viewportTimer);
    }
    this.viewportTimer = null;
    // 还没渲染出来（刚打开、文件为空）时的视口没有意义，别把记住的覆盖掉
    if (!this.canvas || !this.file || !this.doc || this.restoringViewport) {
      return;
    }
    this.plugin.rememberViewport(this.file.path, {
      ...this.canvas.getViewState(),
      sel: this.canvas.getSelectedPath(),
      minimap: this.minimapOpen,
    });
  }
  private restoringViewport = false;

  /**
   * Obsidian 读完文件就把内容填进视图，不看这时视图是不是已经换了别的文件（打开文件、文件在外面被改了都走这里）。
   * 上一篇读得慢（库外的笔记、网盘）、中途又换到下一篇时，上一篇的内容会晚到、盖掉下一篇：
   * 标签页是 B、脑图里是 A，一存盘 B 就被 A 覆盖（#30）。读完发现文件已经换了：先禁止写盘，再按现在的文件重读一遍
   */
  private guardLoads(): void {
    const base = (
      TextFileView.prototype as unknown as {
        loadFileInternal?: (f: TFile, c: boolean) => Promise<void>;
      }
    ).loadFileInternal;
    // 内部方法：哪天 Obsidian 改了名就不挂，照旧由它自己读
    if (typeof base !== "function") {
      return;
    }
    (
      this as unknown as { loadFileInternal: (f: TFile, c: boolean) => Promise<void> }
    ).loadFileInternal = async (file: TFile, clear: boolean) => {
      await base.call(this, file, clear);
      for (let i = 0; i < 3 && this.file && this.file !== file; i++) {
        const cur: TFile = this.file;
        (this as unknown as { lastSavedData: string | null }).lastSavedData = null;
        await base.call(this, cur, true);
        file = cur;
      }
    };
  }

  /** 卸载前把正在输入的内容提交，Obsidian 随后会 save(true) 写盘 */
  async onUnloadFile(file: TFile): Promise<void> {
    this.temporaryNoticeFile = null;
    this.rememberViewportNow();
    this.canvas?.flush();
    this.flushImageSweep();
    ++this.loadEpoch;
    const session = this.session;
    await session?.flush();
    await super.onUnloadFile(file);
    this.unsubscribeSession?.();
    this.unsubscribeSession = null;
    this.session = null;
    this.sessionFile = null;
    if (session) {
      await this.plugin.documents.release(file, session);
    }
  }

  /** 今天这张图的到期数（工具栏「复习 N」、小绿点、右键「复习这个分支」用） */
  private reviewDue: { ids: Set<string>; count: number; paths: string[] } | null = null;
  private unsubReview: (() => void) | null = null;
  private reviewSeq = 0;

  async refreshReview(): Promise<void> {
    const file = this.file;
    const seq = ++this.reviewSeq;
    const on = !!file && file.extension === "md" && this.canvas?.reviewState() !== FocusMode.None;
    const due = on && file ? await this.plugin.review.dueNodes(file).catch(() => null) : null;
    if (seq !== this.reviewSeq) {
      return;
    }
    this.reviewDue = due;
    this.canvas?.refreshReview();
  }

  /**
   * 原地复习：排期和复习标签页同一套（同一个牌组文件），画布负责遮、揭开、选中和画按钮。
   * 卡片从画布里的这张图直接读（不读磁盘：刚补的 rv 可能还没存）
   */
  async startMapReview(branch: string | null): Promise<void> {
    const file = this.file;
    const canvas = this.canvas;
    if (!file || !canvas || !this.doc || canvas.reviewState() === FocusMode.None) {
      return;
    }
    canvas.ensureReviewIds();
    const doc = this.doc;
    const deckId = deckIdOf(doc.frontmatter);
    if (!deckId) {
      return;
    }
    const svc = this.plugin.review;
    const data = await svc.store.deck(deckId, file.path);
    const cards = extractCards(doc).filter(
      (c) => c.id && (branch === null || under(pathOf(c.node), branch)),
    );
    const kindOf = new Map(cards.map((c) => [c.id!, c.kind]));
    const session = new Session(
      [{ deckId, data, cards: cards.map((c) => ({ deckId, id: c.id!, order: c.order })) }],
      svc.prefs(),
      svc.scheduler(),
      Date.now(),
      false,
    );
    const units = {
      m: t("review.unitM"),
      h: t("review.unitH"),
      d: t("review.unitD"),
      mo: t("review.unitMo"),
      y: t("review.unitY"),
    };
    let shownAt = Date.now();
    const driver: MapReviewDriver = {
      next: () => {
        const ref = session.next(Date.now());
        if (!ref) {
          return {
            done: true,
            wait: session.nextLearnAt(),
            note: session.done
              ? t("review.doneStats", {
                  n: session.done,
                  min: Math.max(1, Math.round(session.spent / 60000)),
                })
              : "",
          };
        }
        shownAt = Date.now();
        const c = session.counts();
        const k = session.currentKind();
        return {
          reviewId: ref.id.split(":")[0],
          kind: kindOf.get(ref.id) ?? CardKind.Cloze,
          counts: [c.new, c.learn, c.review],
          current: k === ReviewStage.New ? 0 : k === ReviewStage.Learn ? 1 : 2,
        };
      },
      intervals: () => {
        const now = Date.now();
        const p = session.preview(now);
        return ([1, 2, 3, 4] as Grade[]).map((g) =>
          p ? formatInterval(p[g].due - now, units) : "",
        ) as [string, string, string, string];
      },
      grade: async (g) => {
        const now = Date.now();
        session.grade(g, now, Math.min(now - shownAt, 60_000));
        await svc.store.save(deckId);
        svc.changed();
      },
      undo: async () => {
        if (!session.canUndo()) {
          return false;
        }
        session.current = null;
        if (!session.undo()) {
          return false;
        }
        await svc.store.save(deckId);
        svc.changed();
        return true;
      },
      skip: async () => {
        session.setAside(AsideAction.Bury, Date.now());
        await svc.store.save(deckId);
      },
      openTab: () => void this.plugin.openReview({ file, branch }),
      finish: () => svc.changed(),
    };
    canvas.startMapReview(driver);
  }

  /** 命令、文件菜单：整张图加入 / 移出复习（走画布，能撤销） */
  setWholeReview(on: boolean): boolean {
    if (!this.canvas) {
      return false;
    }
    this.canvas.setWholeReview(on);
    return true;
  }

  /** 复习时按「编辑」跳回来：选中这道题的节点 */
  revealReview(reviewId: string | undefined, path: string): boolean {
    return this.canvas?.revealReview(reviewId, path) ?? false;
  }

  async onClose(): Promise<void> {
    this.unsubReview?.();
    this.canvas?.setZen(false);
    // FileView.onClose 会 loadFile(null) → onUnloadFile → TextFileView.save(true)，
    // 这是视图被替换（切 Markdown 视图、同一标签页打开别的笔记）时最后一次写盘的机会，不能漏掉 super
    this.canvas?.flush();
    if (this.plugin.pdfExcerpt.isOn(this)) {
      this.plugin.pdfExcerpt.stop();
    }
    await super.onClose();
    this.outline?.destroy();
    this.outline = null;
    this.minimap?.destroy();
    this.minimap = null;
    this.canvas?.destroy();
    this.canvas = null;
    this.canvasHostEl = null;
    this.plugin.outlineSidebar?.refresh();
  }

  onPaneMenu(menu: Menu, source: string): void {
    super.onPaneMenu(menu, source);
    menu.addItem((item) =>
      item
        .setTitle(t("menu.openAsMarkdown"))
        .setIcon(MARKDOWN_ICON)
        .setSection("pane")
        .onClick(() => {
          if (this.file) {
            void this.plugin.openAsMarkdown(this.file, this.leaf);
          }
        }),
    );
    menu.addItem((item) =>
      item
        .setTitle(t("command.exportPng"))
        .setIcon("image")
        .setSection("pane")
        .onClick(() => void this.exportPng()),
    );
    menu.addItem((item) =>
      item
        .setTitle(t("command.exportSvg"))
        .setIcon("image")
        .setSection("pane")
        .onClick(() => void this.exportSvg()),
    );
    if (Platform.isDesktopApp) {
      menu.addItem((item) =>
        item
          .setTitle(t("command.exportPdf"))
          .setIcon("file-text")
          .setSection("pane")
          .onClick(() => void this.exportPdf()),
      );
    }
    menu.addItem((item) =>
      item
        .setTitle(t("command.copyPng"))
        .setIcon("copy")
        .setSection("pane")
        .onClick(() => void this.copyPng()),
    );
  }

  // ---------- 导出 ----------

  private async attachmentPath(ext: string): Promise<string> {
    if (!this.file) {
      throw new Error(t("error.noOpenFile"));
    }
    return this.plugin.files.attachmentPath(`${this.file.basename}.${ext}`, this.file.path);
  }

  async exportPng(): Promise<void> {
    if (!this.canvas) {
      return;
    }
    try {
      this.canvas.select(null);
      const canvas = this.canvas;
      const blob = await canvas.withFullTables(async () => svgToPng(await buildSvg(canvas), 2));
      const path = await this.attachmentPath("png");
      await this.plugin.files.create(path, await blob.arrayBuffer());
      new Notice(t("notice.exported", { path }));
    } catch (e) {
      new Notice(t("notice.exportFailed", { error: (e as Error).message }));
    }
  }

  async exportSvg(): Promise<void> {
    if (!this.canvas) {
      return;
    }
    try {
      this.canvas.select(null);
      const canvas = this.canvas;
      const { svg } = await canvas.withFullTables(() => buildSvg(canvas));
      const path = await this.attachmentPath("svg");
      await this.plugin.files.create(path, svg);
      new Notice(t("notice.exported", { path }));
    } catch (e) {
      new Notice(t("notice.exportFailed", { error: (e as Error).message }));
    }
  }

  /** 导出为 PDF（桌面端）：整张图一页，页面按图的大小，矢量 */
  async exportPdf(): Promise<void> {
    if (!this.canvas) {
      return;
    }
    try {
      this.canvas.select(null);
      const canvas = this.canvas;
      const exp = await canvas.withFullTables(() => buildSvg(canvas));
      const data = await svgToPdf(exp);
      const path = await this.attachmentPath("pdf");
      await this.plugin.files.create(path, data);
      new Notice(t("notice.exported", { path }));
    } catch (e) {
      new Notice(t("notice.exportFailed", { error: (e as Error).message }));
    }
  }

  async copyPng(): Promise<void> {
    if (!this.canvas) {
      return;
    }
    try {
      this.canvas.select(null);
      const canvas = this.canvas;
      const blob = await canvas.withFullTables(async () => svgToPng(await buildSvg(canvas), 2));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      new Notice(t("notice.copiedAsImage"));
    } catch (e) {
      new Notice(t("notice.copyFailedWithError", { error: (e as Error).message }));
    }
  }

  /** 有没有还没写盘的改动 */
  hasUnsavedChanges(): boolean {
    return this.session?.dirty ?? false;
  }

  getViewData(): string {
    // 自动保存可能发生在输入途中：先把正在输入的标签/备注同步进树，再交出数据
    this.canvas?.syncPending();
    return this.session?.text ?? this.data;
  }

  /** 脑图这边的文本。文件在外部变了时，Obsidian 调 setViewData 之前已经把 this.data 换成磁盘内容，本地版本靠这个找回 */
  private local = "";

  /**
   * 写盘。库外的笔记（Obsidian 能直接打开库外的 md，路径是 file:/…）：写盘时 Obsidian 发的 modify 事件早于内容就绪，
   * 旁边开着它的 Markdown 读到的还是旧内容、一直不刷新（#30）。写完再通知一次；库内的笔记不受影响
   */
  async save(_clear?: boolean): Promise<void> {
    this.canvas?.syncPending();
    const session = this.session;
    await session?.flush();
    if (session && this.session === session) {
      // TextFileView exposes no mark-saved API. Keep its native flags aligned after our sole write queue succeeds.
      const native = this as unknown as { dirty?: boolean; lastSavedData?: string | null };
      if (
        Object.getOwnPropertyDescriptor(native, "dirty")?.writable &&
        typeof native.dirty === "boolean"
      ) {
        native.dirty = session.dirty;
      }
      if (Object.getOwnPropertyDescriptor(native, "lastSavedData")?.writable) {
        native.lastSavedData = session.saved;
      }
    }
  }

  setViewData(data: string, clear: boolean): void {
    if (
      this.file &&
      this.temporaryNoticeFile !== this.file &&
      documentEditMode(this.file.path) === DocumentEditMode.ContentOnly
    ) {
      this.temporaryNoticeFile = this.file;
      new Notice(t("canvas.temporaryMetadata"));
    }
    // 外面来的内容（打开文件、Markdown 那边改的、同步来的）：先把脑图里还没清理的删除处理掉，再按新内容记下用到的图片
    this.flushImageSweep();
    this.applyViewData(data, clear);
    this.usedImages = this.file ? this.plugin.janitor.images(this.data, this.file.path) : null;
    void this.refreshReview();
  }

  /** 打开文件时把按路径记下的状态放到画布上，返回记下的视口（选中节点要等图建好再用） */
  private restoreFileState(file: TFile | null): SavedViewport | undefined {
    if (!file || !this.canvas) {
      return undefined;
    }
    const p = file.path;
    const saved = this.plugin.getViewport(p);
    if (this.minimapOpen !== (saved?.minimap ?? false)) {
      this.toggleMiniMap();
    }
    this.canvas.setCalloutsHidden(this.plugin.isCalloutsHidden(p));
    this.canvas.setNotesExpanded(this.plugin.isNotesExpanded(p));
    this.canvas.setNoteCards(this.plugin.getNoteCards(p));
    this.canvas.setLocked(this.plugin.isLocked(p));
    if (saved) {
      this.restoringViewport = true;
      try {
        this.canvas.setViewState(saved);
      } finally {
        this.restoringViewport = false;
      }
    } else {
      // 没记过视口（新建的图、关了「记住视口」）：同一个标签页里刚才开着别的图时，画布还停在那张图的位置和缩放，
      // 新图会落到看不见的地方（JackWei 里开着使用指南时新建脑图，一片空白）。重置一下，画好后适应画布
      this.canvas.resetView();
    }
    return saved;
  }

  private applyViewData(_data: string, clear: boolean): void {
    const file = this.file;
    if (!file) {
      return;
    }
    if (this.session && this.sessionFile === file) {
      // TextFileView may deliver a stale read. Confirm disk instead of using its unlabelled payload.
      const session = this.session;
      void session
        .refresh(() => this.plugin.files.read(file))
        .catch((error) => console.error("mindmap-studio: document refresh", error));
      this.data = this.local = session.text;
      return;
    }
    const epoch = ++this.loadEpoch;
    void (async () => {
      const existing = this.plugin.documents.get(file);
      const text = existing?.text ?? (await this.plugin.files.read(file));
      if (epoch !== this.loadEpoch || this.file !== file || !this.canvas) {
        return;
      }
      this.sessionFile = file;
      this.session = this.plugin.documents.attach(file, text);
      this.unsubscribeSession = this.session.subscribe((change) => this.receiveSession(change));
      this.showSession(clear);
    })().catch((error) => {
      console.error("mindmap-studio: document load", error);
      new Notice(String(error));
    });
  }

  private receiveSession(change: DocumentChange): void {
    // Flush the old projection against its old baseline before replacing it. A merged edit emits a newer event.
    if (change.origin !== this) {
      this.canvas?.syncPending();
    }
    if (change.text !== this.session?.text) {
      return;
    }
    this.data = this.local = change.text;
    if (change.recoveredDraft) {
      new Notice(t("notice.externalConflict", { file: this.file?.basename ?? "" }));
    }
    if (change.origin !== this) {
      this.showSession(false);
    }
    this.imagesChanged();
  }

  private showSession(clear: boolean): void {
    if (!this.session) {
      return;
    }
    this.data = this.local = this.session.text;
    this.doc = documentToCanvas(this.session.document, this.plugin.showHidden);
    this.lastFolds = foldedSignature(this.doc);
    this.applyFrontmatterOptions(this.doc);
    const saved = this.restoreFileState(clear ? this.file : null);
    this.canvas?.setDoc(this.doc, false);
    const sub = this.pendingSubpath;
    this.pendingSubpath = null;
    const line = this.pendingLine;
    this.pendingLine = null;
    // 从链接点进来的，定位到链接指的节点；不然恢复上次的选中
    if (sub && this.canvas?.revealSubpath(sub)) {
      return;
    }
    if (line !== null && this.revealLine(line)) {
      return;
    }
    if (saved?.sel != null) {
      this.canvas?.selectPath(saved.sel);
    }
  }

  clear(): void {
    this.data = this.local = "";
    this.doc = null;
    this.loadEpoch++;
  }

  private applyFrontmatterOptions(doc: MindDoc): void {
    if (!this.canvas) {
      return;
    }
    const structure = frontmatterValue(doc.frontmatter, "mindmap-structure");
    this.canvas.setStructure(
      isStructure(structure) ? structure : this.plugin.settings.defaultStructure,
    );
    const theme = frontmatterValue(doc.frontmatter, "mindmap-theme");
    this.canvas.setTheme(isThemeId(theme) ? theme : this.plugin.settings.defaultTheme);
    this.canvas.setEdge(edgeFromFrontmatter((k) => frontmatterValue(doc.frontmatter, k)));
  }

  /** 这张图上次清理以来用到过的图片附件（删除节点时清理不再使用的图片，见 attachment-cleanup.ts） */
  private usedImages: Map<TFile, string[]> | null = null;
  private sweepTimer: number | null = null;

  /** 脑图里的编辑改了文本：撤销让图片链接回来的，马上写回文件；删掉的，停手两秒再清理（剪切后马上粘贴就不动） */
  private imagesChanged(): void {
    if (!this.file) {
      return;
    }
    void this.plugin.janitor.restoreMissing(this.data, this.file.path);
    // 两秒内出现过的图片都记着（撤销回来又删掉的也算），到时候「出现过、现在没了」的才清理
    const seen = this.usedImages ?? new Map<TFile, string[]>();
    for (const [f, links] of this.plugin.janitor.images(this.data, this.file.path)) {
      seen.set(f, [...new Set([...(seen.get(f) ?? []), ...links])]);
    }
    this.usedImages = seen;
    const win = this.contentEl.win;
    if (this.sweepTimer !== null) {
      win.clearTimeout(this.sweepTimer);
    }
    this.sweepTimer = win.setTimeout(() => this.flushImageSweep(), 2000);
  }

  private flushImageSweep(): void {
    if (this.sweepTimer === null) {
      return;
    }
    this.contentEl.win.clearTimeout(this.sweepTimer);
    this.sweepTimer = null;
    const file = this.file;
    if (!file) {
      return;
    }
    const before = this.usedImages;
    const now = this.plugin.janitor.images(this.data, file.path);
    this.usedImages = now;
    if (!before || !this.plugin.settings.cleanAttachments) {
      return;
    }
    const removed = new Map([...before].filter(([f]) => !now.has(f)));
    if (!removed.size) {
      return;
    }
    const path = file.path;
    const snapshot = this.data;
    void this.plugin.janitor.sweep(removed, path, () =>
      this.file?.path === path ? this.data : snapshot,
    );
  }

  /** 上次保存时折叠着的节点（路径），判断这次改动有没有改折叠 */
  private lastFolds: string | null = null;

  private onDocChange(doc: MindDoc): void {
    // 原文里这次没碰到的行保持原样（空行、缩进、行尾空格……），只有改动的地方按插件的格式写
    let next = blankBeforeNodeTables(
      preserveFormat(this.data, serializeMarkdown(doc), (text) =>
        serializeMarkdown(this.parseText(text)),
      ),
    );
    // 设置「列表项下的备注写成引用块」：这次改过的引用块备注后面补空行（合并时会被当成格式差异去掉）
    if (this.plugin.settings.quoteListNotes) {
      next = blankAfterQuotedNotes(next, this.data);
    }
    if (next === this.data) {
      return;
    }
    const session = this.session;
    const file = this.sessionFile;
    if (!session || file !== this.file || doc !== this.doc) {
      return;
    }
    const previous = this.local;
    const accepted = session.submitText(next, previous, this, documentFromCanvas(doc));
    if (accepted && file) {
      this.plugin.fixHeadingLinks(file, strippedMarkerRenames(previous, session.text));
    }
    this.data = this.local = session.text;
    this.imagesChanged();
    // 「Markdown 跟着脑图折叠」：折叠状态变了就马上存，不等 Obsidian 两秒的延迟保存，Markdown 那边才跟得上
    const folds = this.plugin.settings.foldFollow ? foldedSignature(doc) : null;
    if (folds !== null && folds !== this.lastFolds) {
      this.lastFolds = folds;
      void this.save();
      return;
    }
    this.requestSave();
  }

  private persistTheme(theme: ThemeId): void {
    if (!this.doc) {
      return;
    }
    const value = theme === this.plugin.settings.defaultTheme ? null : theme;
    this.doc.frontmatter = setFrontmatterValue(this.doc.frontmatter, "mindmap-theme", value);
    if (!this.doc.frontmatter) {
      this.doc.frontmatter = setFrontmatterValue("", "mindmap", "true");
    }
    this.onDocChange(this.doc);
  }

  private persistEdge(edge: EdgeOptions): void {
    if (!this.doc) {
      return;
    }
    this.doc.frontmatter = setFrontmatterValue(
      this.doc.frontmatter,
      "mindmap-edge",
      edge.shape ?? null,
    );
    this.doc.frontmatter = setFrontmatterValue(
      this.doc.frontmatter,
      "mindmap-edge-dash",
      edge.dashed === undefined ? null : String(edge.dashed),
    );
    this.doc.frontmatter = setFrontmatterValue(
      this.doc.frontmatter,
      "mindmap-edge-corner",
      edge.sharp === undefined ? null : edge.sharp ? "sharp" : "round",
    );
    if (!this.doc.frontmatter) {
      this.doc.frontmatter = setFrontmatterValue("", "mindmap", "true");
    }
    this.onDocChange(this.doc);
  }

  private persistStructure(structure: Structure): void {
    if (!this.doc) {
      return;
    }
    const value = structure === this.plugin.settings.defaultStructure ? null : structure;
    this.doc.frontmatter = setFrontmatterValue(this.doc.frontmatter, "mindmap-structure", value);
    if (!this.doc.frontmatter) {
      this.doc.frontmatter = setFrontmatterValue("", "mindmap", "true");
    }
    this.onDocChange(this.doc);
  }

  private undo(): void {
    if (!this.canvas?.isLocked() && this.session?.undo()) {
      this.requestSave();
    }
  }
  private redo(): void {
    if (!this.canvas?.isLocked() && this.session?.redo()) {
      this.requestSave();
    }
  }

  /** 影响解析结果的设置变了（比如中心主题规则）：按当前文本重新解析 */
  reloadFromSettings(): void {
    if (!this.doc) {
      return;
    }
    // 画布上还没落盘的编辑先交出来，再按新规则重新解析，不然就丢了
    this.canvas?.flush();
    this.session?.reparse();
  }

  /** 按这个视图的规则解析一段文本（文件名作兜底标题、中心主题规则、新节点的写法） */
  private parseText(text: string): MindDoc {
    return parseMarkdown(text, {
      ...this.plugin.rootRule(),
      // 只把标题当节点时新节点一律写成标题，能写到六级
      style: {
        maxHeadingLevel: this.plugin.settings.headingsOnly
          ? 6
          : this.plugin.settings.maxHeadingLevel,
        indent: indentString(this.plugin.settings.indent),
      },
    });
  }
}
