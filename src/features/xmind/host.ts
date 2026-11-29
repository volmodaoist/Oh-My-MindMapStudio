import type { Component } from "obsidian";
import type { CanvasHost } from "@/src/features/canvas";
import type { MindMapSettings } from "@/src/features/settings";

/** XMind 只读视图只使用画布宿主和配置，文件转换由视图自身的 Obsidian API 完成。 */
export interface XmindHost {
  readonly settings: MindMapSettings;
  canvasHost(sourcePath: () => string, component: Component): CanvasHost;
}
