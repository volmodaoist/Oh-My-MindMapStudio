/** 阻止标题解析的跨行块种类。 */
export enum ProtectedBlock {
  Math = "math",
  Comment = "comment",
  HtmlComment = "html-comment",
}

export const FENCE_RE = /^[ \t]{0,3}(`{3,}|~{3,})/;
export interface CodeFence {
  mark: string;
  info: string;
}

/** Opening info may not contain backticks when the delimiter is a backtick fence. */
export function openCodeFence(line: string): CodeFence | null {
  const match = FENCE_RE.exec(line);
  if (!match) {
    return null;
  }
  const info = line.slice(match[0].length).trim();
  if (match[1][0] === "`" && info.includes("`")) {
    return null;
  }
  return { mark: match[1], info };
}

/** A closing fence has the same character, enough markers, and only trailing whitespace. */
export function closesCodeFence(line: string, fence: CodeFence): boolean {
  const match = FENCE_RE.exec(line);
  return (
    !!match &&
    match[1][0] === fence.mark[0] &&
    match[1].length >= fence.mark.length &&
    !line.slice(match[0].length).trim()
  );
}

/**
 * 笔记里哪几行在代码块（``` ~~~）、公式块（$$）、开头的 frontmatter 里面：按行数围栏，不靠语法树。
 * 返回长度为 count 的数组，第 i 项是第 i 行（从 0 数）是不是在里面（围栏那一行本身也算）
 */
export function fencedLines(
  line: (i: number) => string,
  count: number,
  frontmatter = true,
): boolean[] {
  const out = new Array<boolean>(count).fill(false);
  let i = 0;
  if (frontmatter && count && line(0).trim() === "---") {
    let end = 1;
    while (end < count && !/^(---|\.\.\.)\s*$/.test(line(end))) {
      end++;
    }
    for (; i <= Math.min(end, count - 1); i++) {
      out[i] = true;
    }
  }
  let fence: ProtectedBlock.Math | CodeFence | null = null;
  for (; i < count; i++) {
    const raw = line(i);
    const opening = openCodeFence(raw);
    if (fence !== null) {
      out[i] = true;
      if (fence === ProtectedBlock.Math ? /^\s*\$\$\s*$/.test(raw) : closesCodeFence(raw, fence)) {
        fence = null;
      }
    } else if (opening) {
      out[i] = true;
      fence = opening;
    } else if (/^\s*\$\$/.test(raw)) {
      out[i] = true;
      if (!/^\s*\$\$.*\S.*\$\$\s*$/.test(raw)) {
        fence = ProtectedBlock.Math;
      }
    }
  }
  return out;
}
