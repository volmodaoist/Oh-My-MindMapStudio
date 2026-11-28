import { fencedLines } from "./fence";

export interface FootnoteDefinition { id: string; body: string; lineStart: number; lineEnd: number }
const DEFINITION = /^ {0,3}\[\^([^\]\n]+)\]:[ \t]*(.*)$/;
const INLINE = /`+[^`]*`+|\$\$?[^$]*\$\$?|\\[\\[\]]|\[\^([^\]\n]+)\]/g;

/** Read-only syntax index. Definitions and their continuation lines retain their original source. */
export function footnoteDefinitions(source: string, frontmatter = true): FootnoteDefinition[] {
  const lines = source.split("\n"), fenced = fencedLines(i => lines[i], lines.length, frontmatter);
  const definitions: FootnoteDefinition[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (fenced[i]) continue;
    const match = DEFINITION.exec(lines[i]); if (!match) continue;
    const start = i, body = [match[2]];
    while (i + 1 < lines.length) {
      const next = lines[i + 1];
      if (/^[ \t]+\S/.test(next)) { body.push(next.replace(/^(?: {1,4}|\t)/, "")); i++; }
      else if (!next.trim() && /^[ \t]+\S/.test(lines[i + 2] ?? "")) { body.push(""); i++; }
      else break;
    }
    definitions.push({ id: match[1], body: body.join("\n"), lineStart: start, lineEnd: i });
  }
  return definitions;
}

/** Reference order excludes definitions, fenced/indented code, inline code, math and escaped brackets. */
export function footnoteReferences(source: string, frontmatter = true): string[] {
  const lines = source.split("\n"), fenced = fencedLines(i => lines[i], lines.length, frontmatter);
  for (const definition of footnoteDefinitions(source, frontmatter)) for (let i = definition.lineStart; i <= definition.lineEnd; i++) fenced[i] = true;
  return lines.flatMap((line, i) => fenced[i] || /^(?: {4}|\t)/.test(line) ? [] : [...line.matchAll(INLINE)].flatMap(match => match[1] ? [match[1]] : []));
}
