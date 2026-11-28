import type { MarkdownSource } from "@/src/domain/document";

export function splitDocumentSource(text: string): MarkdownSource {
  const match = /^(---\r?\n[\s\S]*?\r?\n---[^\S\r\n]*)(\r?\n(?:[ \t]*\r?\n)*)?/.exec(text);
  return {
    frontmatter: match?.[1] ?? null,
    gap: match?.[2] ?? "",
    body: match ? text.slice(match[0].length) : text,
  };
}
