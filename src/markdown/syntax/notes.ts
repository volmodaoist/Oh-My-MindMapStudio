import { TokenKind } from "./tokens";
import { tokenize, cannotInterrupt, FENCE_RE, LIST_RE } from "./tokens";
const NOTE_CALLOUT = "> [!note]";

/**
 * 备注里是否有会被解析成节点的行（代码块内的不算）。
 * inList：备注写在列表项下面（缩进）。不在列表里时，按 CommonMark 紧跟在文字后面的「2026. 年底」这类
 * 不从 1 开始的有序项、空列表项只是续行，不会变成节点，不用包 —— 包了会渲染成引用块，显示就变了
 */
/** listsOk：只把标题当节点时，标题备注里的列表读回来还是备注，不用包起来 */
export function noteNeedsEscape(note: string, inList = true, listsOk = false): boolean {
  if (!note) {
    return false;
  }
  const tokens = tokenize(note.split("\n"));
  return tokens.some((t, i) => {
    if (t.t === TokenKind.Heading) {
      return true;
    }
    if (t.t !== TokenKind.List || listsOk) {
      return false;
    }
    if (inList || !cannotInterrupt(t, tokens[i - 1])) {
      return true;
    }
    tokens[i] = { t: TokenKind.Line, raw: t.raw };
    return false;
  });
}

// ---------- 列表项备注写成引用块（设置「列表项下的备注写成引用块」） ----------
// 列表项下面紧跟的缩进行在 Obsidian 里算列表项那一段的续行，和节点文字合成一段，首行缩进之类的样式对不齐；
// 每行前加 > 就是列表项里一个独立的引用块。整段包成 > [!note] 的（备注里有列表、标题）和节点表格不动

const CALLOUT_HEAD = /^> ?\[!/;

/** 备注 → 写进文件的引用块：每行前加 >（空行写成单独一个 >） */
export function quoteListNote(note: string): string {
  if (!note || isEscapedNote(note) || CALLOUT_HEAD.test(note)) {
    return note;
  }
  return note
    .split("\n")
    .map((l) => (l === "" ? ">" : `> ${l}`))
    .join("\n");
}

/** 文件里整段都是 > 开头的列表项备注 → 去掉一层 >（标注块 > [!type] 不算，原样留着） */
export function unquoteListNote(note: string): string {
  const lines = note.split("\n");
  if (!lines.length || CALLOUT_HEAD.test(lines[0]) || !lines.every((l) => l.startsWith(">"))) {
    return note;
  }
  return lines.map((l) => l.replace(/^> ?/, "")).join("\n");
}

/**
 * 合并写回（preserveFormat）后补空行：引用块备注后面紧跟列表项时，实时预览会把那个列表项也画进引用块。
 * 序列化时已经空了一行，但合并会把它当成格式差异、按原文去掉，这里补回来。
 * 只补这次改过的：引用块里有原文没有的行，或者后面紧跟的列表项是原文没有的；没碰过的旧备注一个字不动
 */
export function blankAfterQuotedNotes(text: string, original: string): string {
  const lines = text.split("\n");
  const old = new Set(original.split("\n"));
  const quote = (l: string | undefined) => l !== undefined && /^[ \t]+>/.test(l);
  const out: string[] = [];
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    out.push(l);
    if (FENCE_RE.test(l)) {
      fence = !fence;
    }
    if (fence || !quote(l) || quote(lines[i + 1])) {
      continue;
    }
    const next = lines[i + 1];
    if (next === undefined || !LIST_RE.test(next)) {
      continue;
    }
    let j = i;
    while (j > 0 && quote(lines[j - 1])) {
      j--;
    }
    // 补的是和引用块同样缩进的空白行，不是真正的空行（见 serializeMarkdown 里的说明）
    if (lines.slice(j, i + 1).some((x) => !old.has(x)) || !old.has(next)) {
      out.push(l.match(/^[ \t]*/)![0]);
    }
  }
  return out.join("\n");
}

export function isEscapedNote(note: string): boolean {
  const lines = note.split("\n");
  return (
    lines[0]?.trim() === NOTE_CALLOUT && lines.slice(1).every((l) => l === "" || l.startsWith(">"))
  );
}

export function escapeNote(plain: string): string {
  return [NOTE_CALLOUT, ...plain.split("\n").map((l) => (l === "" ? ">" : `> ${l}`))].join("\n");
}

/** 存储形式 → 用户看到的原文 */
export function unescapeNote(note: string): string {
  if (!isEscapedNote(note)) {
    return note;
  }
  return note
    .split("\n")
    .slice(1)
    .map((l) => l.replace(/^> ?/, ""))
    .join("\n");
}

/** 用户输入的原文 → 存储形式（只在必要时包装） */
export function normalizeNote(plain: string, inList = true, listsOk = false): string {
  return noteNeedsEscape(plain, inList, listsOk) ? escapeNote(plain) : plain;
}
