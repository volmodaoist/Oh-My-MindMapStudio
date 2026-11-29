import type { Plugin } from "obsidian";
import type { ColorMemory } from "@/src/ui/formatting";
import type { ViewportStore } from "@/src/platform/state";
import type { ReviewService } from "@/src/features/review/service";
import type { MindMapSettings } from "./settings";
import type { ThemeEditorHost } from "./themes";

/** 设置界面通过配置和操作端口工作，不依赖组合根的具体实现。 */
export interface SettingsHost extends Plugin, ThemeEditorHost {
  settings: MindMapSettings;
  colorMemory: ColorMemory;
  viewports: ViewportStore;
  review: ReviewService;
  applyCustomThemes(): void;
  applyDisplayScale(redraw?: boolean): void;
  resetNodeDecor(): void;
  reloadMaps(): void;
  applyToolbarPosition(): void;
  applyEmbedToolbar(): void;
  applyCustomMarkers(): void;
  updateSplitSyncButtons(): void;
  applyNoteTags(): void;
  syncFolds(): void;
  saveSettings(): Promise<void>;
}
