import { fencedLines } from "./fence";

export interface FootnoteDefinition {
  id: string;
  body: string;
  lineStart: number;
  lineEnd: number;
}
const DEFINITION = /^ {0,3}\[\^([^\]\n]+)\]:[ \t]*(.*)$/;
const INLINE = /`+[^`]*`+|\$\$?[^$]*\$\$?|\\[\\[\]]|\[\^([^\]\n]+)\]/g;

/** Read-only syntax index. Definitions and their continuation lines retain their original source. */
export function footnoteDefinitions(source: string, frontmatter = true): FootnoteDefinition[] {
  const lines = source.split("\n");
  const fenced = fencedLines((i) => lines[i], lines.length, frontmatter);
  const definitions: FootnoteDefinition[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (fenced[i]) {
      continue;
    }
    const match = DEFINITION.exec(lines[i]);
    if (!match) {
      continue;
    }
    const start = i;
    const body = [match[2]];
    while (i + 1 < lines.length) {
      const next = lines[i + 1];
      if (/^[ \t]+\S/.test(next)) {
        body.push(next.replace(/^(?: {1,4}|\t)/, ""));
        i++;
      } else if (!next.trim() && /^[ \t]+\S/.test(lines[i + 2] ?? "")) {
        body.push("");
        i++;
      } else {
        break;
      }
    }
    definitions.push({ id: match[1], body: body.join("\n"), lineStart: start, lineEnd: i });
  }
  return definitions;
}

/** Reference order excludes definitions, fenced/indented code, inline code, math and escaped brackets. */
export function footnoteReferences(source: string, frontmatter = true): string[] {
  const lines = source.split("\n");
  const fenced = fencedLines((i) => lines[i], lines.length, frontmatter);
  for (const definition of footnoteDefinitions(source, frontmatter)) {
    for (let i = definition.lineStart; i <= definition.lineEnd; i++) {
      fenced[i] = true;
    }
  }
  return lines.flatMap((line, i) =>
    fenced[i] || /^(?: {4}|\t)/.test(line)
      ? []
      : [...line.matchAll(INLINE)].flatMap((match) => (match[1] ? [match[1]] : [])),
  );
}

/** Only trailing definitions move to document scope; fenced examples and interleaved body stay in place. */
export function splitTrailingFootnotes(source: string): { content: string; footnotes?: string } {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const definitions = footnoteDefinitions(lines.join("\n"));
  let end = lines.length;
  let start = end;
  for (const definition of [...definitions].reverse()) {
    if (lines.slice(definition.lineEnd + 1, end).some((line) => line.trim())) {
      break;
    }
    start = definition.lineStart;
    end = start;
  }
  if (start === lines.length) {
    return { content: source };
  }
  // Offsets are found in the original text so CRLF and source baselines retain their exact bytes.
  const original = source.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g) ?? [];
  const offset = original.slice(0, start).join("").length;
  return { content: source.slice(0, offset), footnotes: source.slice(offset) };
}
