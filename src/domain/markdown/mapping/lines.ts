import { TokenKind } from "@/src/domain/markdown/syntax";
import { findByPath, isAncestor, pathOf, type MindNode } from "@/src/domain/mindmap/nodes";
import { parseMarkdown } from "@/src/domain/markdown/parse/document-parse";
import type { RootRule } from "@/src/domain/markdown/parse/options";
import { tokenize } from "@/src/domain/markdown/syntax";
/** 文本里的标题文字（Obsidian 链接 [[笔记#标题]] 用的那个），代码围栏里的不算 */
export function headingTexts(src: string): string[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  let start = 0;
  if (lines[0] === "---") {
    const end = lines.findIndex((l, i) => i > 0 && /^---[ \t]*$/.test(l));
    if (end > 0) {
      start = end + 1;
    }
  }
  return tokenize(lines.slice(start)).flatMap((t) =>
    t.t === TokenKind.Heading ? [t.text.replace(/[ \t]+#+[ \t]*$/, "").trim()] : [],
  );
}

/**
 * 写回前后标题文字的变化里，哪些只是去掉了行末的 %%标记%%（老写法迁到新写法）：旧标题 → 新标题。
 * 别的笔记里 [[笔记#旧标题]] 的链接要跟着改，不然就断了
 */
export function strippedMarkerRenames(before: string, after: string): Map<string, string> {
  const old = headingTexts(before);
  const now = new Set(headingTexts(after));
  const out = new Map<string, string>();
  for (const h of old) {
    if (!h.includes("%%") || now.has(h)) {
      continue;
    }
    const clean = h.replace(/[ \t]*%%(?:[^%]|%(?!%))*?%%[ \t]*$/, "").trim();
    if (clean && clean !== h && now.has(clean)) {
      out.set(h, clean);
    }
  }
  return out;
}

/** 路径对应的节点在文本里的行号（0 起）；没有一级标题时根节点没有自己的行，给正文第一行 */
export function lineOfPath(src: string, path: string, rule: RootRule = {}): number | null {
  const lines = new Map<MindNode, number>();
  const doc = parseMarkdown(src, { lines, ...rule });
  const node = findByPath(doc.root, path);
  if (!node || node.virtual) {
    return null;
  }
  const line = lines.get(node);
  if (line !== undefined) {
    return line;
  }
  if (node === doc.root) {
    return doc.frontmatter ? doc.frontmatter.split("\n").length : 0;
  }
  return null;
}

/** 某一行属于哪个节点（节点行，或它下面的备注 / 段落）；在 frontmatter 或第一个节点之前返回 null */
export function pathAtLine(src: string, line: number, rule: RootRule = {}): string | null {
  const lines = new Map<MindNode, number>();
  parseMarkdown(src, { lines, ...rule });
  let best: MindNode | null = null;
  let bestLine = -1;
  for (const [node, l] of lines) {
    if (l <= line && l > bestLine) {
      best = node;
      bestLine = l;
    }
  }
  return best ? pathOf(best) : null;
}

/**
 * Markdown 跟着脑图折叠用：文本里每个节点所在的行，以及折叠着（%%fold%%、有子节点）的节点要折起来的行范围
 * [from, to]（0 起，含两端）：从节点那一行到它整个分支（连同备注）最后一个非空行。根节点不折。
 * paths 是折叠着的节点路径，内容没变、只是行号挪了的时候靠它判断要不要重新应用
 */
export function foldPlan(
  src: string,
  rule: RootRule = {},
): {
  nodeLines: Set<number>;
  lineOf: Map<string, number>;
  folds: { from: number; to: number }[];
  paths: string[];
} {
  const lines = new Map<MindNode, number>();
  parseMarkdown(src, { lines, ...rule });
  const text = src.split("\n");
  const sorted = [...lines.entries()].sort((a, b) => a[1] - b[1]);
  const folds: { from: number; to: number }[] = [];
  const paths: string[] = [];
  for (const [node, from] of sorted) {
    if (!node.folded || !node.parent || !node.children.length) {
      continue;
    }
    // 分支到下一个不在它下面的节点为止；后面没有了就到文末
    const next = sorted.find(([n, l]) => l > from && n !== node && !isAncestor(node, n));
    let to = (next ? next[1] : text.length) - 1;
    while (to > from && !text[to].trim()) {
      to--;
    }
    if (to <= from) {
      continue;
    }
    folds.push({ from, to });
    paths.push(pathOf(node));
  }
  const lineOf = new Map<string, number>();
  for (const [node, l] of sorted) {
    lineOf.set(pathOf(node), l);
  }
  return { nodeLines: new Set(lines.values()), lineOf, folds, paths };
}

/** 全局搜索打开文件时传的 { match: { content, matches: [[起, 止], …] } }：第一处匹配在第几行（从 0 数） */
export function matchLine(state: unknown): number | null {
  const m = (state as { match?: { content?: unknown; matches?: unknown } } | null)?.match;
  if (!m || typeof m.content !== "string" || !Array.isArray(m.matches)) {
    return null;
  }
  const first = m.matches[0] as unknown;
  const from: unknown = Array.isArray(first) ? (first as unknown[])[0] : null;
  if (typeof from !== "number" || from < 0 || from > m.content.length) {
    return null;
  }
  let line = 0;
  for (let i = m.content.indexOf("\n"); i >= 0 && i < from; i = m.content.indexOf("\n", i + 1)) {
    line++;
  }
  return line;
}
