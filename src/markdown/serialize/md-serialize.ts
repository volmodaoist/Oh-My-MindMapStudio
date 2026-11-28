import {
  orderedBullet,
  fileChildren,
  fixTopics,
  normalizeBoxes,
  nodeFromCanvas,
  type MindDoc,
  type MindNode,
} from "@/src/engine/nodes";
import { normalizeNote, quoteListNote, isEscapedNote } from "@/src/markdown/syntax";
import { normalizeKinds } from "@/src/markdown/structure/structure";
export function serializeMarkdown(doc: MindDoc): string {
  if (doc.root.virtual && !fileChildren(doc.root).length) {
    return (
      (doc.frontmatter ? doc.frontmatter + (doc.source?.gap ?? "\n\n") : "") +
      doc.preamble +
      (doc.footnotes ? (doc.preamble.trim() ? "\n\n" : "") + doc.footnotes : "")
    );
  }
  normalizeBoxes(doc.root);
  fixTopics(doc.root);
  normalizeKinds(doc);
  const out: string[] = [];
  const ensureBlank = () => {
    // 列表最后一项后面的 listGap 空白行：列表到这里结束了，换成真正的空行
    if (out.length && out[out.length - 1].trim() === "") {
      out[out.length - 1] = "";
    } else if (out.length) {
      out.push("");
    }
  };
  const pushBlock = (text: string) => {
    if (!text) {
      return;
    }
    out.push(...text.replace(/\r\n?/g, "\n").split("\n"));
  };

  if (doc.frontmatter) {
    out.push(...doc.frontmatter.split("\n"));
  }
  if (doc.preamble) {
    ensureBlank();
    pushBlock(doc.preamble);
  }

  const { style } = doc;
  // 最近写出的节点行（标题连同标记行、列表项）是谁、写完时 out 有多长：之后没再写别的，下一个标题就是紧跟着它
  let lastNode: MindNode | null = null;
  let nodeEnd = -1;

  const emitHeading = (node: MindNode, level: number) => {
    // 原文标题习惯紧挨着写时，紧跟在节点后面的标题不空行；中心主题后面、备注段落后面照样空一行
    const tight = !style.blankBeforeHeading && out.length === nodeEnd && lastNode !== doc.root;
    if (!tight) {
      ensureBlank();
    }
    const source = nodeFromCanvas(node).data.source;
    const [text, ...directives] = source.raw.split("\n");
    out.push(`${"#".repeat(level)} ${text}`.trimEnd());
    if (directives.length) {
      for (let i = 0; i < (node.markerGap ?? 0); i++) {
        out.push("");
      }
      out.push(...directives);
    }
    lastNode = node;
    nodeEnd = out.length;
    if (node.body) {
      ensureBlank();
      pushBlock(normalizeNote(node.body, false, style.headingsOnly));
    }
    const kids = fileChildren(node);
    const headingKids = kids.filter((c) => c.kind === "heading" && level < 6);
    // 列表子节点先于标题子节点写出（标题会吞掉后面所有列表，顺序只能如此）
    const listKids = kids.filter((c) => !headingKids.includes(c));
    if (listKids.length) {
      if (node.body || style.blankBeforeList) {
        ensureBlank();
      }
      for (const c of listKids) {
        emitList(c, 0);
      }
    }
    if (node.tail) {
      ensureBlank();
      pushBlock(normalizeNote(node.tail, false, style.headingsOnly));
    }
    for (const c of headingKids) {
      emitHeading(c, level + 1);
    }
  };

  /** 一段属于某一层的文字（列表项里的要缩进到那一层），前后空一行，和列表分开 */
  const emitBlock = (text: string, depth: number) => {
    ensureBlank();
    for (const l of normalizeNote(text, depth > 0).split("\n")) {
      out.push(l === "" ? "" : `${style.indent.repeat(depth)}${l}`);
    }
    ensureBlank();
  };

  /**
   * 编号组里列表项的项目符号：按顺序从起始数字往下写；原文整组都写成同一个数字（全是 1.）的照旧。
   * 没改过的笔记写回来和原文一样
   */
  const numbered = new Map<MindNode, string[]>();
  const numberedBullet = (node: MindNode): string | null => {
    const p = node.parent;
    if (!p?.numbered || node.kind !== "list") {
      return null;
    }
    let list = numbered.get(p);
    if (!list) {
      const kids = fileChildren(p).filter((c) => c.kind === "list");
      const ord = kids.map((c) => orderedBullet(c.bullet));
      const start = ord[0]?.n ?? 1;
      const delim = ord.find(Boolean)?.delim ?? ".";
      const lazy = kids.length > 1 && ord.every((o) => o && o.n === ord[0]!.n);
      const pad = ord[0]?.pad ?? 0;
      list = kids.map((_, i) => `${String(lazy ? start : start + i).padStart(pad, "0")}${delim}`);
      numbered.set(p, list);
      kids.forEach((c, i) => numberedIdx.set(c, i));
    }
    const i = numberedIdx.get(node);
    return i === undefined ? null : list[i];
  };
  const numberedIdx = new Map<MindNode, number>();

  const emitList = (node: MindNode, depth: number) => {
    if (node.lead) {
      emitBlock(node.lead, depth);
    }
    const bullet = numberedBullet(node) ?? (node.bullet || style.bullet);
    const blockId = node.blockId ? ` ^${node.blockId}` : "";
    const [text, ...directives] = nodeFromCanvas(node).data.source.raw.split("\n");
    out.push(
      `${style.indent.repeat(depth)}${bullet} ${text}${blockId}`.trimEnd() +
        (node.hardBreak ? "  " : ""),
    );
    for (const line of directives) {
      out.push(`${style.indent.repeat(depth + 1)}${line}`);
    }
    lastNode = node;
    nodeEnd = out.length;
    if (node.body) {
      let note = normalizeNote(node.body);
      // 设置「列表项下的备注写成引用块」：每行前加 >（节点表格不包，不然节点里认不出表格）
      const plainNote = note;
      if (doc.style.quoteListNotes && !(node.table && note.startsWith("|"))) {
        note = quoteListNote(note);
      }
      const quoted = note !== plainNote;
      const noteIndent = style.indent.repeat(depth + 1);
      // 节点里的表格（%%table%%）：列表项和表格之间空一行，没装表格插件时 Obsidian 的阅读视图才认得出是表格
      // 插件自己插进列表中间的空行都写成「只有备注缩进的空白行」（listGap）：Markdown 里一样是空行，
      // 但 Outliner 这类插件把真正的空行当列表结束，上下移动跨不过去
      if (node.table && note.startsWith("|")) {
        out.push(noteIndent);
      }
      for (const l of note.split("\n")) {
        out.push(l === "" ? "" : `${noteIndent}${l}`);
      }
      // 包成标注块、引用块的备注后面空一行：实时预览会把缩进的引用块后面紧跟的列表项（子节点、兄弟）也算进引用块
      if (isEscapedNote(note) || quoted) {
        out.push(noteIndent);
      }
    }
    for (const c of fileChildren(node)) {
      emitList(c, depth + 1);
    }
    if (node.tail) {
      emitBlock(node.tail, depth + 1);
    }
  };

  const root = doc.root;
  if (doc.rootFromHeading) {
    emitHeading(root, 1);
  } else {
    if (root.body) {
      ensureBlank();
      pushBlock(normalizeNote(root.body, false, style.headingsOnly));
    }
    const level = Math.max(1, root.level + 1);
    const rootKids = fileChildren(root);
    const headingKids = rootKids.filter((c) => c.kind === "heading");
    const listKids = rootKids.filter((c) => c.kind !== "heading");
    if (listKids.length) {
      if (root.body) {
        ensureBlank();
      }
      for (const c of listKids) {
        emitList(c, 0);
      }
    }
    if (root.tail) {
      ensureBlank();
      pushBlock(normalizeNote(root.tail, false, style.headingsOnly));
    }
    for (const c of headingKids) {
      emitHeading(c, Math.min(level, 6));
    }
  }

  if (doc.footnotes) {
    ensureBlank();
    pushBlock(doc.footnotes);
  }
  while (out.length && out[out.length - 1].trim() === "") {
    out.pop();
  }
  return out.join("\n") + "\n";
}
