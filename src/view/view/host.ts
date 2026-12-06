import type { FileRepository } from "@/src/services/files";
import { MarkdownMode } from "@/src/infrastructure/obsidian/markdown-mode";
import type { Component, HoverParent, PluginManifest, TFile, WorkspaceLeaf } from "obsidian";
import type { CanvasHost, CanvasOptions, QuickSetting } from "@/src/view/canvas";
import type { MindMapSettings } from "@/src/view/settings";
import type { RootRule } from "@/src/domain/markdown";
import type { DocumentRegistry } from "@/src/services/document";
import type { AttachmentJanitor } from "@/src/infrastructure/repositories/files";
import type { NoteCards, SavedViewport } from "@/src/infrastructure/repositories/state";
import type { OutlineSidebar } from "@/src/infrastructure/obsidian";
import type { PdfExcerpt } from "@/src/view/pdf-excerpt";
import type { ReviewService } from "@/src/infrastructure/review/service";
import type { MindMapView } from "./view";

/** 文件视图需要的配置、会话与宿主操作；主类只负责提供这些能力。 */
export interface MindmapViewHost {
  readonly files: FileRepository<TFile>;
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
