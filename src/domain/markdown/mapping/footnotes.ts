import {
  footnoteDefinitions,
  footnoteReferences,
  unescapeNote,
} from "@/src/domain/markdown/syntax";
import { fileChildren, type MindDoc, type MindNode } from "@/src/domain/mindmap/nodes";

/** File-scoped definition; references do not assign it to a node or navigation target. */
export interface IndexedFootnote {
  body: string;
  number: number;
}

/** One document-wide read model; hidden definitions remain readable without changing the tree. */
export function indexFootnotes(doc: MindDoc): Map<string, IndexedFootnote> {
  const entries: { label: string; note: string }[] = [];
  const visit = (node: MindNode) => {
    if (node.lead.includes("[^")) {
      entries.push({ label: "", note: unescapeNote(node.lead) });
    }
    if (!node.virtual && (node.text.includes("[^") || node.body.includes("[^"))) {
      entries.push({ label: node.text, note: unescapeNote(node.body) });
    }
    for (const child of fileChildren(node)) {
      visit(child);
    }
    if (node.tail.includes("[^")) {
      entries.push({ label: "", note: unescapeNote(node.tail) });
    }
  };
  entries.push({ label: "", note: doc.preamble ?? "" });
  visit(doc.root);
  if (doc.footnotes) {
    entries.push({ label: "", note: doc.footnotes });
  }
  const result = new Map<string, IndexedFootnote>();
  for (const entry of entries) {
    for (const def of footnoteDefinitions(entry.note, false)) {
      if (!result.has(def.id)) {
        result.set(def.id, { body: def.body, number: 0 });
      }
    }
  }
  let number = 0;
  if (!result.size) {
    return result;
  }
  for (const entry of entries) {
    for (const id of footnoteReferences(`${entry.label}\n${entry.note}`, false)) {
      const definition = result.get(id);
      if (definition && !definition.number) {
        definition.number = ++number;
      }
    }
  }
  return result;
}

/** A node may share definitions with other nodes. Repeated references are shown once, in source order. */
export function footnoteHoverText(
  markdown: string,
  index: ReadonlyMap<string, IndexedFootnote>,
): string | null {
  const bodies = [...new Set(footnoteReferences(markdown, false))].flatMap((id) => {
    const definition = index.get(id);
    return definition?.body ? [definition.body] : [];
  });
  return bodies.length ? bodies.join("\n\n---\n\n") : null;
}
