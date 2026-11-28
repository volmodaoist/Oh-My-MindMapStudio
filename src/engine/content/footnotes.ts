import { footnoteDefinitions, footnoteReferences, unescapeNote } from "@/src/markdown/syntax";
import { fileChildren, type MindDoc, type MindNode } from "@/src/engine/nodes";

export interface IndexedFootnote { body: string; uid: string; number: number }

/** One document-wide read model; hidden definitions remain readable without changing the tree. */
export function indexFootnotes(doc: MindDoc): Map<string, IndexedFootnote> {
  const entries: { uid: string; label: string; note: string }[] = [];
  const visit = (node: MindNode) => {
    if (node.lead.includes("[^")) entries.push({ uid: node.parent?.id ?? node.id, label: "", note: unescapeNote(node.lead) });
    if (!node.virtual && (node.text.includes("[^") || node.body.includes("[^"))) entries.push({ uid: node.id, label: node.text, note: unescapeNote(node.body) });
    for (const child of fileChildren(node)) visit(child);
    if (node.tail.includes("[^")) entries.push({ uid: node.id, label: "", note: unescapeNote(node.tail) });
  };
  entries.push({ uid: "", label: "", note: doc.preamble ?? "" }); visit(doc.root);
  const result = new Map<string, IndexedFootnote>();
  for (const entry of entries) for (const def of footnoteDefinitions(entry.note, false)) {
    if (!result.has(def.id)) result.set(def.id, { body: def.body, uid: entry.uid, number: 0 });
  }
  let number = 0;
  if (!result.size) return result;
  for (const entry of entries) for (const id of footnoteReferences(`${entry.label}\n${entry.note}`, false)) {
    const definition = result.get(id); if (definition && !definition.number) definition.number = ++number;
  }
  return result;
}
