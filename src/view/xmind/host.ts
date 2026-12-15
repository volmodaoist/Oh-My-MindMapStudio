import type { FileRepository } from "@/src/services/files";
import type { Component, TFile } from "obsidian";
import type { CanvasHost } from "@/src/view/canvas";
import type { MindMapSettings } from "@/src/view/settings";

/** XMind 只读视图只使用画布宿主和配置，文件读写经 Repository 完成。 */
export interface XmindHost {
  readonly files: FileRepository<TFile>;
  readonly settings: MindMapSettings;
  canvasHost(sourcePath: () => string, component: Component): CanvasHost;
}
