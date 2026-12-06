import { MindmapApiError, MindmapErrorCode } from "@/src/infrastructure/openapi/errors";
import type { RendererRegistration } from "./model";

/** 注册表只管理扩展所有权；活动组件和异步挂载由渲染宿主管理。 */
export class RendererRegistry {
  private entries = new Map<string, RendererRegistration>();
  private languages = new Map<string, RendererRegistration>();
  private listeners = new Set<() => void>();
  private closed = false;

  get(language: string): RendererRegistration | undefined {
    return this.languages.get(language.toLowerCase());
  }

  register(input: RendererRegistration): () => void {
    if (this.closed) {
      throw new MindmapApiError(MindmapErrorCode.Disposed, "渲染扩展注册表已卸载");
    }
    const languages = [
      ...new Set(input.languages.map((language) => language.trim().toLowerCase())),
    ];
    if (
      !input.id.trim() ||
      !languages.length ||
      languages.some((language) => !/^[\w+-]+$/.test(language)) ||
      typeof input.mount !== "function"
    ) {
      throw new MindmapApiError(
        MindmapErrorCode.InvalidRenderer,
        "请提供扩展 ID、围栏语言和挂载函数",
      );
    }
    if (this.entries.has(input.id) || languages.some((language) => this.languages.has(language))) {
      throw new MindmapApiError(MindmapErrorCode.DuplicateRenderer, "扩展 ID 或围栏语言已注册");
    }
    const entry: RendererRegistration = { ...input, languages };
    this.entries.set(entry.id, entry);
    for (const language of languages) {
      this.languages.set(language, entry);
    }
    this.notify();
    return () => {
      if (this.entries.get(entry.id) !== entry) {
        return;
      }
      this.entries.delete(entry.id);
      for (const language of languages) {
        this.languages.delete(language);
      }
      this.notify();
    };
  }

  subscribe(listener: () => void): () => void {
    if (this.closed) {
      throw new MindmapApiError(MindmapErrorCode.Disposed, "渲染扩展注册表已卸载");
    }
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (error) {
        console.error("mindmap-studio: renderer registration", error);
      }
    }
  }

  dispose(): void {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.entries.clear();
    this.languages.clear();
    this.notify();
    this.listeners.clear();
  }
}
