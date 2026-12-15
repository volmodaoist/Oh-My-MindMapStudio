import type { MarkdownDocument } from "@/src/domain/document";
import { documentToCanvas } from "@/src/domain/markdown/projection";
import { preserveFormat } from "@/src/domain/markdown/merge";
import { parseDocument } from "@/src/domain/markdown/parse/document-parse";
import { serializeMarkdown } from "./md-serialize";
/** Normalized form is used only for semantic comparison; it is never written merely by opening a file. */
export function normalizeDocument(document: MarkdownDocument): string {
  return serializeMarkdown(documentToCanvas(document, true)).replace(/\r\n?/g, "\n");
}
export function serializeDocument(document: MarkdownDocument): string {
  const { source } = document;
  const original = (source.frontmatter ?? "") + source.gap + source.body;
  return preserveFormat(original, normalizeDocument(document), (text) =>
    normalizeDocument(
      parseDocument(text, {
        style: document.style,
        headingsOnly: document.style.headingsOnly,
        quoteListNotes: document.style.quoteListNotes,
      }),
    ),
  );
}
