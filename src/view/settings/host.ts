import type { Plugin } from "obsidian";
import type { ColorMemory } from "@/src/view/components/formatting";
import type { ViewportStore } from "@/src/infrastructure/repositories/state";
import type { ReviewService } from "@/src/infrastructure/review/service";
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
  applyLanguage(): void;
  applyEmbedToolbar(): void;
  applyCustomMarkers(): void;
  updateSplitSyncButtons(): void;
  applyNoteTags(): void;
  syncFolds(): void;
  saveSettings(): Promise<void>;
}
