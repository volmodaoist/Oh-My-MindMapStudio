import type { FileRepository } from "@/src/services/files";
import type { Component, HoverParent, Plugin, TFile } from "obsidian";
import type { CanvasHost } from "@/src/view/canvas";
import type { MindMapSettings } from "@/src/view/settings";
import type { ColorMemory } from "@/src/view/components/formatting";
import type { RootRule } from "@/src/domain/markdown";

/** 嵌入注册和渲染需要的宿主能力；正文写入仍经 CanvasHost 的受控端口。 */
export interface EmbedHost extends Plugin {
  readonly files: FileRepository<TFile>;
  settings: MindMapSettings;
  colorMemory: ColorMemory;
  canvasHost(
    sourcePath: () => string,
    component: Component,
    hoverParent?: HoverParent,
    opts?: { mapPreview?: boolean },
  ): CanvasHost;
  isMindMapFile(path: string): boolean;
  rootRule(): RootRule;
  saveSettingsSoon(): void;
  notePopoverSize: {
    get(): { w: number; h: number } | undefined;
    set(size: { w: number; h: number }): void;
  };
}
