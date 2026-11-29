import type { Component, HoverParent, Plugin } from "obsidian";
import type { CanvasHost } from "@/src/features/canvas";
import type { MindMapSettings } from "@/src/features/settings";
import type { ColorMemory } from "@/src/ui/formatting";
import type { RootRule } from "@/src/markdown";

/** 嵌入注册和渲染需要的宿主能力；正文写入仍经 CanvasHost 的受控端口。 */
export interface EmbedHost extends Plugin {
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
