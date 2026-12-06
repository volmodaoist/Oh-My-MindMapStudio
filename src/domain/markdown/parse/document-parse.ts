import type { MarkdownDocument } from "@/src/domain/document";
import { type MindDoc } from "@/src/domain/mindmap/nodes";
import { documentFromCanvas, documentToCanvas } from "@/src/domain/markdown/projection";
import type { ParseOptions } from "./options";
import { parseOutline } from "./md-parse";
export function parseDocument(source: string, options: ParseOptions = {}): MarkdownDocument {
  return documentFromCanvas(parseOutline(source, { ...options, showHidden: true }));
}
export function parseMarkdown(source: string, options: ParseOptions = {}): MindDoc {
  // Line mapping retains object identities from parsing; other callers project the same canonical document.
  if (options.lines) {
    return parseOutline(source, options);
  }
  return documentToCanvas(parseDocument(source, options), !!options.showHidden);
}
