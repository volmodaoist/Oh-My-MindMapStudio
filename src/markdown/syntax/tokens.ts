import { FENCE_RE, openCodeFence, closesCodeFence, type CodeFence } from "./fence";
export { FENCE_RE } from "./fence";
export const HEADING_RE = /^(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
export const LIST_RE = /^([ \t]*)([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
export type Token =
  | { t: "heading"; level: number; text: string }
  | { t: "list"; ws: string; bullet: string; text: string; raw: string }
  | { t: "line"; raw: string };

export function tokenize(lines: string[]): Token[] {
  const out: Token[] = [];
  let fence: CodeFence | null = null;
  let block: "math" | "comment" | "html-comment" | null = null;
  for (const raw of lines) {
    if (block) {
      out.push({ t: "line", raw });
      if (
        (block === "math" && /^\s*\$\$\s*$/.test(raw)) ||
        (block === "comment" && raw.includes("%%")) ||
        (block === "html-comment" && raw.includes("-->"))
      ) {
        block = null;
      }
      continue;
    }
    const f = openCodeFence(raw);
    if (fence) {
      if (closesCodeFence(raw, fence)) {
        fence = null;
      }
      out.push({ t: "line", raw });
      continue;
    }
    if (f) {
      fence = f;
      out.push({ t: "line", raw });
      continue;
    }
    if (
      /^\s*\$\$/.test(raw) ||
      (/^\s*%%/.test(raw) && !/%%.*%%/.test(raw)) ||
      /^\s*<!--/.test(raw)
    ) {
      out.push({ t: "line", raw });
      if (/^\s*\$\$/.test(raw) && !/^\s*\$\$.*\S.*\$\$\s*$/.test(raw)) {
        block = "math";
      } else if (/^\s*%%/.test(raw)) {
        block = "comment";
      } else if (!raw.includes("-->")) {
        block = "html-comment";
      }
      continue;
    }
    const h = HEADING_RE.exec(raw);
    if (h) {
      out.push({ t: "heading", level: h[1].length, text: h[2] ?? "" });
      continue;
    }
    const l = LIST_RE.exec(raw);
    if (l) {
      out.push({ t: "list", ws: l[1], bullet: l[2], text: l[3], raw });
      continue;
    }
    out.push({ t: "line", raw });
  }
  return out;
}

const BLOCK_TAGS =
  "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
const INTERRUPT_RE = new RegExp(
  [
    `^ {0,3}<(?:script|pre|style|textarea)(?:\\s|>|$)`,
    `^ {0,3}<(?:!--|\\?|![A-Za-z]|!\\[CDATA\\[)`,
    `^ {0,3}</?(?:${BLOCK_TAGS})(?:\\s|/?>|$)`,
    "^ {0,3}(?:```|~~~)",
    "^ {0,3}>",
    "^ {0,3}([-*_])(?:[ \\t]*\\1){2,}[ \\t]*$",
  ].join("|"),
  "i",
);

/**
 * 这一行会不会另起一个块：HTML 块（如 <!-- 注释 -->）、代码围栏、引用、分隔线。
 * 这些紧跟在列表项后面也不是它的懒续行，而是结束了列表、属于外面那一层 ——
 * 归进列表项的话，写回时会被缩进进列表项里，渲染出来就变了（比如 Fav Sync 的 <!-- fav-sync:end --> 被挪进最后一项）
 */
export function interruptsParagraph(line: string): boolean {
  return INTERRUPT_RE.test(line);
}

export function cannotInterrupt(
  tok: { bullet: string; text: string },
  prev: Token | undefined,
): boolean {
  const afterText = prev?.t === "line" && prev.raw.trim() !== "" && !FENCE_RE.test(prev.raw);
  return (
    afterText &&
    ((/^\d/.test(tok.bullet) && parseInt(tok.bullet, 10) !== 1) || tok.text.trim() === "")
  );
}
