import type { MarkdownNodeData, NodeSource } from "@/src/domain/document";
import { nodeMarkdown } from "@/src/domain/document";
import { plainText } from "@/src/domain/content";
import { parseNodeAttributes } from "./node-attributes";

/** 保存完整原文，显示基线和属性同次解析；调用方提供结构，不在这里推断文件层级。 */
export function parseNodeSource(
  raw: string,
  structure: Pick<NodeSource, "kind" | "level" | "bullet">,
  uid: string,
): MarkdownNodeData {
  const inline = /[ \t]*%%(?:[^%\r\n]|%(?!%))*%%[ \t]*$/.exec(raw);
  const source: NodeSource = {
    raw,
    derivedText: "",
    ...structure,
    ...(inline ? { inlineDirective: inline[0] } : {}),
  };
  const text = plainText(nodeMarkdown(source)).trim();
  source.derivedText = text;
  return {
    uid,
    text,
    source,
    attrs: parseNodeAttributes(inline?.[0] ?? ""),
  };
}
