export function indentWidth(ws: string): number {
  let w = 0;
  for (const ch of ws) {
    w += ch === "\t" ? 4 : 1;
  }
  return w;
}

export function leadingWs(line: string): string {
  return /^[ \t]*/.exec(line)![0];
}

export function trimBlankLines(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === "") {
    start++;
  }
  while (end > start && lines[end - 1].trim() === "") {
    end--;
  }
  return lines.slice(start, end);
}

/** 去掉各行共同的最小缩进（空行不参与） */
export function dedent(lines: string[]): string[] {
  let min = Infinity;
  for (const l of lines) {
    if (l.trim() === "") {
      continue;
    }
    min = Math.min(min, leadingWs(l).length);
  }
  if (!isFinite(min) || min === 0) {
    return lines;
  }
  return lines.map((l) => (l.trim() === "" ? "" : l.slice(min)));
}

export function joinNote(lines: string[]): string {
  return trimBlankLines(lines).join("\n");
}

export function detectIndent(samples: string[]): string | null {
  if (!samples.length) {
    return null;
  }
  if (samples.some((s) => s.includes("\t"))) {
    return "\t";
  }
  const min = Math.min(...samples.map((s) => s.length));
  return " ".repeat(Math.max(1, min));
}

export function mostCommon(items: string[]): string | null {
  if (!items.length) {
    return null;
  }
  const counts = new Map<string, number>();
  for (const i of items) {
    counts.set(i, (counts.get(i) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}
