import type { MarkdownNodeData, NodeSource } from "./model";

/** 显示文本被直接编辑时，原文基线过期；接受原文编辑应同步重建两者。 */
export function isNodeTextEdited(data: MarkdownNodeData): boolean {
  return data.text !== data.source.derivedText;
}
/** 编辑器/渲染器读取行内 Markdown，隐藏指令通过独立的属性通道处理。 */
export function nodeMarkdown(source: NodeSource): string {
  let raw = source.raw;
  const tail = source.directiveTail;
  if (tail && raw.endsWith(`\n${tail}`)) {
    raw = raw.slice(0, -tail.length - 1);
  }
  if (source.inlineDirective) {
    const end = raw.indexOf("\n");
    const first = end < 0 ? raw : raw.slice(0, end);
    if (first.endsWith(source.inlineDirective)) {
      raw = first.slice(0, -source.inlineDirective.length) + (end < 0 ? "" : raw.slice(end));
    }
  }
  return raw;
}
