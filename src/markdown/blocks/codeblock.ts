/**
 * 嵌入脑图的写回：在宿主笔记文本里找到 ```mindmap（或 ```gogoga-mindmap）代码块并替换其内容。
 * 优先用渲染时拿到的行号，行号对不上（上文被编辑过、块被移动）就按内容找唯一匹配。
 */

import { fencedBlocks, replaceFencedBlock } from "./fenced-blocks";

function isMindmapLanguage(language: string): boolean {
  return language === "mindmap" || language === "gogoga-mindmap";
}

export interface BlockRange {
  /** 开围栏所在行（0 起） */
  lineStart: number;
  /** 闭围栏所在行 */
  lineEnd: number;
}

function stripTrailingNewline(s: string): string {
  return s.replace(/\n$/, "");
}

/** 列出文本里所有 mindmap 代码块 */
export function findMindmapBlocks(text: string): (BlockRange & { inner: string })[] {
  return fencedBlocks(text)
    .filter((block) => isMindmapLanguage(block.language))
    .map((block) => ({
      lineStart: block.lineStart,
      lineEnd: block.lineEnd,
      inner: stripTrailingNewline(block.source),
    }));
}

/**
 * 定位要写回的块：hint 行号处若正好是一个内容等于 expectedInner 的 mindmap 块就用它，
 * 否则在全文里找内容相同的块，唯一才算数。
 */
export function locateBlock(
  text: string,
  hint: BlockRange | null,
  expectedInner: string,
): BlockRange | null {
  const expected = stripTrailingNewline(expectedInner);
  const blocks = findMindmapBlocks(text);
  if (hint) {
    const hit = blocks.find((b) => b.lineStart === hint.lineStart && b.lineEnd === hint.lineEnd);
    if (hit && stripTrailingNewline(hit.inner) === expected) {
      return { lineStart: hit.lineStart, lineEnd: hit.lineEnd };
    }
  }
  const same = blocks.filter((b) => stripTrailingNewline(b.inner) === expected);
  if (same.length === 1) {
    return { lineStart: same[0].lineStart, lineEnd: same[0].lineEnd };
  }
  return null;
}

/** 用 nextInner 替换 range 里的块内容，返回新文本 */
export function replaceBlock(text: string, range: BlockRange, nextInner: string): string {
  const blocks = fencedBlocks(text);
  const index = blocks.findIndex(
    (block) =>
      isMindmapLanguage(block.language) &&
      block.lineStart === range.lineStart &&
      block.lineEnd === range.lineEnd,
  );
  if (index < 0) {
    throw new Error("导图代码块已移动或删除");
  }
  return replaceFencedBlock(text, index, blocks[index].source, stripTrailingNewline(nextInner));
}
