/** Markdown 显示文本派生；原文始终由 source 保留。 */
import { highlightColor } from "./format";

export function plainText(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/<\/?(?:span|mark)\b[^>]*>/gi, "")
    .replace(/!\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_: string, a: string, b?: string) => b ?? a)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(
      /\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`|~~(.+?)~~|==(.+?)==/g,
      (_: string, a?: string, b?: string, c?: string, d?: string, e?: string) =>
        a ?? b ?? c ?? d ?? (e !== undefined ? e.slice(highlightColor(e)?.length ?? 0) : ""),
    )
    .replace(/\\([!-/:-@[-`{-~])/g, "$1");
}
