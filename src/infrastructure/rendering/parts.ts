import { fencedBlocks } from "@/src/domain/markdown/blocks";
import type {
  RendererRegistry,
  RendererRegistration,
} from "@/src/infrastructure/openapi/renderers";

/** 渲染策略与围栏语言分开；注册扩展优先，既有 CodeTab/TikZ 作为默认策略。 */
export enum ContentKind {
  Markdown = "markdown",
  Extension = "extension",
  CodeTab = "tab",
  Tikz = "tikz",
}

export interface ContentPart {
  source: string;
  kind: ContentKind;
  language?: string;
  blockIndex?: number;
  registration?: RendererRegistration;
}

/** 拆分只确定策略和原文位置；普通代码仍交宿主 MarkdownRenderer 处理。 */
export function splitContent(markdown: string, registry: RendererRegistry): ContentPart[] {
  const out: ContentPart[] = [];
  let position = 0;
  fencedBlocks(markdown).forEach((block, blockIndex) => {
    const registration = registry.get(block.language);
    if (!registration && block.language !== "tab" && block.language !== "tikz") {
      return;
    }
    if (block.start > position) {
      out.push({ kind: ContentKind.Markdown, source: markdown.slice(position, block.start) });
    }
    const kind = registration
      ? ContentKind.Extension
      : block.language === "tab"
        ? ContentKind.CodeTab
        : ContentKind.Tikz;
    out.push({
      kind,
      language: block.language,
      source: kind === ContentKind.Tikz ? markdown.slice(block.start, block.end) : block.source,
      blockIndex,
      registration,
    });
    position = block.end;
  });
  if (position < markdown.length) {
    out.push({ kind: ContentKind.Markdown, source: markdown.slice(position) });
  }
  return out;
}
