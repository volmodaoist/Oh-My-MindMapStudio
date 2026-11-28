import type { Token } from "@/src/markdown/syntax";
import type { MarkdownSource } from "@/src/domain/document";
import { isDirectiveLine } from "@/src/markdown/syntax";
/** Directives may be separated from a heading by blank lines; retain their gap as source metadata. */
export function readSource(
  text: string,
  start: number,
  tokens: Token[],
): { raw: string; end: number; gap: number } {
  const directives: string[] = [];
  let end = start;
  let at = start + 1;
  while (tokens[at]?.t === "line" && (tokens[at] as { raw: string }).raw.trim() === "") {
    at++;
  }
  const gap = at - start - 1;
  while (tokens[at]?.t === "line" && isDirectiveLine((tokens[at] as { raw: string }).raw)) {
    directives.push((tokens[at] as { raw: string }).raw.trim());
    end = at++;
  }
  return { raw: [text, ...directives].join("\n"), end, gap: directives.length ? gap : 0 };
}
export function splitDocumentSource(text: string): MarkdownSource {
  const match = /^(---\r?\n[\s\S]*?\r?\n---[^\S\r\n]*)(\r?\n(?:[ \t]*\r?\n)*)?/.exec(text);
  return {
    frontmatter: match?.[1] ?? null,
    gap: match?.[2] ?? "",
    body: match ? text.slice(match[0].length) : text,
  };
}
