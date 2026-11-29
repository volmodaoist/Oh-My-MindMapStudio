import { MarkdownMode } from "@/src/platform/workspace/markdown-mode";
import type { Component, HoverParent, PluginManifest, TFile, WorkspaceLeaf } from "obsidian";
import type { CanvasHost, CanvasOptions, QuickSetting } from "@/src/features/canvas";
import type { MindMapSettings } from "@/src/features/settings";
import type { RootRule } from "@/src/markdown";
import type { DocumentRegistry } from "@/src/services/document";
import type { AttachmentJanitor } from "@/src/platform/files";
import type { NoteCards, SavedViewport } from "@/src/platform/state";
import type { OutlineSidebar } from "@/src/platform/workspace";
import type { PdfExcerpt } from "@/src/features/pdf-excerpt";
import type { ReviewService } from "@/src/features/review/service";
import type { MindMapView } from "./view";

/** 文件视图需要的配置、会话与宿主操作；主类只负责提供这些能力。 */
export interface MindmapViewHost {
  readonly manifest: PluginManifest;
  readonly settings: MindMapSettings;
  readonly documents: DocumentRegistry<TFile>;
  readonly janitor: AttachmentJanitor;
  readonly review: ReviewService;
  readonly pdfExcerpt: PdfExcerpt;
  readonly outlineSidebar: OutlineSidebar | null;
  readonly showHidden: boolean;
  canvasHost(
    sourcePath: () => string,
    component: Component,
    hoverParent?: HoverParent,
    opts?: { mapPreview?: boolean },
  ): CanvasHost;
  canvasPreferences(): Partial<CanvasOptions>;
  quickSettings(): QuickSetting[];
  rootRule(): RootRule;
  saveSettings(): Promise<void>;
  applyToolbarPosition(except?: MindMapView): void;
  fixHeadingLinks(file: TFile, renames: Map<string, string>): void;
  isOwnHotkey(ev: KeyboardEvent): boolean;
  ownHotkeyCommand(ev: KeyboardEvent): string | null;
  openAsMarkdown(file: TFile, leaf: WorkspaceLeaf, mode?: MarkdownMode): Promise<void>;
  openReview(target?: { file: TFile; branch: string | null }): Promise<void>;
  openSideBySide(file: TFile, leaf?: WorkspaceLeaf): Promise<void>;
  setSyncSplit(on: boolean): Promise<void>;
  swapSides(leaf: WorkspaceLeaf): Promise<boolean>;
  syncMarkdownToMap(from: MindMapView): void;
  toggleShowHidden(): void;
  reviewSuspended(file: TFile, reviewId: string): boolean;
  reviewUnsuspend(file: TFile, reviewId: string): Promise<void>;
  getNoteCards(path: string): NoteCards | undefined;
  getViewport(path: string): SavedViewport | undefined;
  rememberViewport(path: string, viewport: Omit<SavedViewport, "at">): void;
  isCalloutsHidden(path: string): boolean;
  isLocked(path: string): boolean;
  isNotesExpanded(path: string): boolean;
  setCalloutsHidden(path: string, hidden: boolean): void;
  setLocked(path: string, locked: boolean): void;
  setNoteCards(path: string, cards: NoteCards): void;
  setNotesExpanded(path: string, expanded: boolean): void;
}
