export interface FencedBlock {
  start: number;
  end: number;
  language: string;
  source: string;
  opener: string;
  closer: string;
}

/** Byte offsets into the original JS string; a shorter nested fence never closes the outer block. */
export function fencedBlocks(markdown: string): FencedBlock[] {
  const lines = [...markdown.matchAll(/[^\n]*(?:\n|$)/g)].filter(line => line[0]);
  const out: FencedBlock[] = [];
  for (let i = 0; i < lines.length; i++) {
    const opening = /^ {0,3}(`{3,}|~{3,})([^\r\n]*)/.exec(lines[i][0]);
    if (!opening || opening[1][0] === "`" && opening[2].includes("`")) continue;
    const start = lines[i].index, body = start + lines[i][0].length;
    let end = i + 1;
    for (; end < lines.length; end++) {
      const closing = /^ {0,3}(`{3,}|~{3,})[ \t]*\r?\n?$/.exec(lines[end][0]);
      if (closing && closing[1][0] === opening[1][0] && closing[1].length >= opening[1].length) break;
    }
    if (end === lines.length) break;
    const close = lines[end];
    out.push({ start, end: close.index + close[0].length, language: opening[2].trim().split(/\s/)[0].toLowerCase(), source: markdown.slice(body, close.index), opener: lines[i][0], closer: close[0] });
    i = end;
  }
  return out;
}

/** Guard the current block body before replacing it; lengthen its delimiters if the new source requires it. */
export function replaceFencedBlock(markdown: string, index: number, expected: string, next: string | null): string {
  const block = fencedBlocks(markdown)[index];
  if (!block || block.source !== expected) throw new Error("代码块已被其他编辑修改，请重新打开后再保存");
  let replacement = "";
  if (next !== null) {
    const delimiter = /(`{3,}|~{3,})/.exec(block.opener)![1];
    const char = delimiter[0];
    const runs = [...next.matchAll(/^ {0,3}(`+|~+)[ \t]*$/gm)].filter(match => match[1][0] === char).map(match => match[1].length);
    const fence = char.repeat(Math.max(delimiter.length, ...runs.map(length => length + 1)));
    const opener = block.opener.replace(delimiter, fence), closer = block.closer.replace(/`{3,}|~{3,}/, fence);
    const newline = block.opener.endsWith("\r\n") ? "\r\n" : "\n";
    replacement = opener + next + (next.endsWith("\n") ? "" : newline) + closer;
  }
  return markdown.slice(0, block.start) + replacement + markdown.slice(block.end);
}
