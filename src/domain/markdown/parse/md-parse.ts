import { TokenKind } from "@/src/domain/markdown/syntax";
import { NodeKind } from "@/src/domain/document";
import { splitTrailingFootnotes, parseNodeSource } from "@/src/domain/markdown/syntax";
import { splitDocumentSource } from "./source-record";
import {
  attachSummaryTopics,
  orderedBullet,
  walkAll,
  fixTopics,
  createNode,
  stripHidden,
  type DocStyle,
  type MindDoc,
  type MindNode,
} from "@/src/domain/mindmap/nodes";
import { nodeToCanvas, nodeFromCanvas } from "@/src/domain/markdown/projection";
import type { ParseOptions } from "./options";
import { DEFAULT_STYLE, splitBlockId } from "@/src/domain/markdown/syntax";
import { tokenize, cannotInterrupt, interruptsParagraph } from "@/src/domain/markdown/syntax";
import { unquoteListNote } from "@/src/domain/markdown/syntax";
import {
  indentWidth,
  leadingWs,
  joinNote,
  dedent,
  trimBlankLines,
  detectIndent,
  mostCommon,
} from "@/src/domain/markdown/syntax";
export function parseOutline(src: string, opts: ParseOptions = {}, fragment = false): MindDoc {
  const { content, footnotes } = splitTrailingFootnotes(src);
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  if (lines.length && lines[lines.length - 1] === "") {
    lines.pop();
  }

  let frontmatter = "";
  let start = 0;
  if (lines[0] === "---") {
    const end = lines.findIndex((l, i) => i > 0 && /^---[ \t]*$/.test(l));
    if (end > 0) {
      frontmatter = lines.slice(0, end + 1).join("\n");
      start = end + 1;
    }
  }

  const tokens = tokenize(lines.slice(start));

  // 单树直接投影中心；多树以不可见容器提供统一遍历入口。
  const root = createNode({ parent: null, kind: NodeKind.Heading, level: 0 });
  const h1Count = tokens.filter((t) => t.t === TokenKind.Heading && t.level === 1).length;
  const rootFromHeading = h1Count === 1;
  const firstRoot = tokens.findIndex((t) => t.t === TokenKind.Heading && t.level === 1);

  const preamble: string[] = [];
  const headingStack: MindNode[] = [root];
  let listStack: { indent: number; node: MindNode }[] = [];
  const noteBuf = new Map<MindNode, string[]>();
  const tailBuf = new Map<MindNode, string[]>();
  const leadBuf = new Map<MindNode, string[]>();
  let target: { node: MindNode; buf: Map<MindNode, string[]> } = { node: root, buf: noteBuf };
  let seenRoot = false;
  let prevWasBlank = true;
  let lastListItem: MindNode | null = null;

  const push = (t: { node: MindNode; buf: Map<MindNode, string[]> }, line: string) => {
    const arr = t.buf.get(t.node) ?? [];
    arr.push(line);
    t.buf.set(t.node, arr);
  };

  const indents: string[] = [];
  const bullets: string[] = [];
  let blankBeforeList: boolean | null = null;
  let prevTokenWasHeading = false;
  let blankSinceHeading = false;
  // 标题紧跟在上一个节点行（标题、它的标记行、列表项）后面时，原文中间空没空行，数一数按多的来。
  // 中心主题后面、备注和段落后面的不算：那里空一行是另一回事
  let afterNode = false;
  let blankSinceNode = false;
  let headingGaps = 0;
  let headingTight = 0;

  for (let ti = 0; ti < tokens.length; ti++) {
    if (!fragment && (firstRoot < 0 || ti < firstRoot)) {
      preamble.push(lines[start + ti]);
      continue;
    }
    let tok = tokens[ti];
    // CommonMark：不从 1 开始的有序列表、空的列表项不能打断段落，新开列表时紧跟在一行文字后面就只是那段文字的续行。
    // 不照这条认，删掉「1.」之后剩下的「2. 3.」挨着上面的文字写回，渲染出来列表就没了，我们却以为还是列表。
    // 已经在列表里（同一个列表的下一项、备注后面的下一项）不受这条限制
    if (tok.t === TokenKind.List && !listStack.length && cannotInterrupt(tok, tokens[ti - 1])) {
      // 改写回 tokens：下一行的「3.」看到的前一行就是文字，同样算续行
      tok = tokens[ti] = { t: TokenKind.Line, raw: tok.raw };
    }
    // 只把标题当节点：列表项就是普通的一行，跟着段落进标题的备注
    if (tok.t === TokenKind.List && opts.headingsOnly) {
      tok = tokens[ti] = { t: TokenKind.Line, raw: tok.raw };
    }
    // tokenize 一行出一个 token，所以 token 序号加上 frontmatter 的行数就是源文本行号
    const lineNo = start + ti;
    if (tok.t === TokenKind.Heading) {
      if (afterNode) {
        if (blankSinceNode) {
          headingGaps++;
        } else {
          headingTight++;
        }
      }
      const { text: headingText, blockId } = splitBlockId(tok.text);
      const parsed = nodeToCanvas({
        data: parseNodeSource(
          headingText,
          { kind: NodeKind.Heading, level: tok.level, bullet: "" },
          root.id,
        ),
        children: [],
      });
      const { text } = parsed;
      const marker = { ...parsed, num: parsed.numbered, summaryTopic: parsed.topicSpan };
      if (!seenRoot && rootFromHeading) {
        seenRoot = true;
        root.documentData = parsed.documentData;
        root.text = text;
        root.annotation = parsed.annotation;
        root.color = marker.color;
        root.folded = marker.folded;
        root.box = marker.box;
        root.summary = marker.summary;
        root.width = marker.width;
        root.side = marker.side;
        root.layout = marker.layout;
        root.review = marker.review;
        root.reviewId = marker.reviewId;
        // 中心主题上的 float、hide 没有意义，但原样保留，写回不改用户的文本
        root.float = marker.float;
        root.hidden = marker.hidden;
        root.table = marker.table;
        root.numbered = marker.num;
        root.callout = marker.callout;
        root.calloutColor = marker.calloutColor;
        root.anchor = marker.anchor;
        root.rels = marker.rels;
        root.blockId = blockId;
        root.level = 1;
        root.kind = NodeKind.Heading;
        opts.lines?.set(root, lineNo);
        // 根之前的文本是 preamble
        const pre = noteBuf.get(root) ?? [];
        preamble.push(...pre);
        noteBuf.delete(root);
        target = { node: root, buf: noteBuf };
        afterNode = false;
      } else {
        while (
          headingStack.length > 1 &&
          headingStack[headingStack.length - 1].level >= tok.level
        ) {
          headingStack.pop();
        }
        const parent = headingStack[headingStack.length - 1];
        const node = createNode({
          parent,
          blockId,
          documentData: parsed.documentData,
          kind: NodeKind.Heading,
          level: tok.level,
          text,
          annotation: parsed.annotation,
          color: marker.color,
          folded: marker.folded,
          box: marker.box,
          summary: marker.summary,
          width: marker.width,
          side: marker.side,
          layout: marker.layout,
          review: marker.review,
          reviewId: marker.reviewId,
          float: marker.float,
          callout: marker.callout,
          calloutColor: marker.calloutColor,
          hidden: marker.hidden,
          table: marker.table,
          numbered: marker.num,
          anchor: marker.anchor,
          rels: marker.rels,
          topicSpan: marker.summaryTopic,
        });
        node.documentData = { ...parsed.documentData!, uid: node.id };
        parent.children.push(node);
        headingStack.push(node);
        opts.lines?.set(node, lineNo);
        target = { node, buf: noteBuf };
        afterNode = true;
      }
      listStack = [];
      lastListItem = null;
      prevWasBlank = false;
      prevTokenWasHeading = true;
      blankSinceHeading = false;
      blankSinceNode = false;
      continue;
    }

    if (tok.t === TokenKind.List) {
      const indent = indentWidth(tok.ws);
      while (listStack.length && listStack[listStack.length - 1].indent >= indent) {
        listStack.pop();
      }
      const parent = listStack.length
        ? listStack[listStack.length - 1].node
        : headingStack[headingStack.length - 1];
      const { text: withoutId, blockId } = splitBlockId(tok.text);
      const parsed = nodeToCanvas({
        data: parseNodeSource(
          withoutId,
          { kind: NodeKind.List, level: 0, bullet: tok.bullet },
          "pending",
        ),
        children: [],
      });
      const { text } = parsed;
      const marker = { ...parsed, num: parsed.numbered, summaryTopic: parsed.topicSpan };
      const node = createNode({
        parent,
        kind: NodeKind.List,
        level: 0,
        text,
        annotation: parsed.annotation,
        color: marker.color,
        folded: marker.folded,
        box: marker.box,
        summary: marker.summary,
        width: marker.width,
        side: marker.side,
        layout: marker.layout,
        review: marker.review,
        reviewId: marker.reviewId,
        float: marker.float,
        callout: marker.callout,
        calloutColor: marker.calloutColor,
        hidden: marker.hidden,
        table: marker.table,
        numbered: marker.num,
        anchor: marker.anchor,
        rels: marker.rels,
        topicSpan: marker.summaryTopic,
        bullet: tok.bullet,
        blockId,
      });
      node.documentData = { ...parsed.documentData!, uid: node.id };
      if (/\S {2,}$/.test(tok.text)) {
        node.hardBreak = true;
      }
      // 父节点的子节点后面先来了一段文字、接着又来列表项：那段文字夹在两个列表项之间，是这一项的前置段落
      const pending = tailBuf.get(parent);
      if (pending?.some((l) => l.trim() !== "")) {
        leadBuf.set(node, pending);
        tailBuf.delete(parent);
      }
      parent.children.push(node);
      listStack.push({ indent, node });
      opts.lines?.set(node, lineNo);
      target = { node, buf: noteBuf };
      lastListItem = node;
      if (tok.ws) {
        indents.push(tok.ws);
      }
      bullets.push(tok.bullet);
      if (prevTokenWasHeading && blankBeforeList === null) {
        blankBeforeList = blankSinceHeading;
      }
      prevWasBlank = false;
      prevTokenWasHeading = false;
      afterNode = true;
      blankSinceNode = false;
      continue;
    }

    const raw = tok.raw;
    const blank = raw.trim() === "";
    if (blank) {
      push(target, "");
      prevWasBlank = true;
      if (prevTokenWasHeading) {
        blankSinceHeading = true;
      }
      if (afterNode) {
        blankSinceNode = true;
      }
      continue;
    }
    prevTokenWasHeading = false;
    afterNode = false;
    if (listStack.length) {
      const indent = indentWidth(leadingWs(raw));
      if (!prevWasBlank && lastListItem && !interruptsParagraph(raw)) {
        // 紧跟在列表项后面的非空行：懒延续，归该项（能打断段落的块不算，见 interruptsParagraph）
        push({ node: lastListItem, buf: noteBuf }, raw);
      } else {
        while (listStack.length && listStack[listStack.length - 1].indent >= indent) {
          listStack.pop();
        }
        if (listStack.length) {
          const item = listStack[listStack.length - 1].node;
          lastListItem = item;
          // 已经有子列表了：这段在子列表后面，不是备注（备注写在子列表前面，归过去顺序就反了）
          target = { node: item, buf: item.children.length ? tailBuf : noteBuf };
          push(target, raw);
        } else {
          lastListItem = null;
          target = { node: headingStack[headingStack.length - 1], buf: tailBuf };
          push(target, raw);
        }
      }
    } else {
      push(target, raw);
    }
    prevWasBlank = false;
  }

  // 把缓冲区落到节点上
  const finalize = (node: MindNode) => {
    const n = noteBuf.get(node);
    if (n) {
      node.body = joinNote(node.kind === NodeKind.List ? dedent(trimBlankLines(n)) : n);
    }
    if (node.body && node.kind === NodeKind.List && opts.quoteListNotes) {
      node.body = unquoteListNote(node.body);
    }
    // 列表项的 tail / lead 带着所在层的缩进，去掉；标题下的不缩进
    const plain = (lines: string[], inList: boolean) =>
      joinNote(inList ? dedent(trimBlankLines(lines)) : lines);
    const t = tailBuf.get(node);
    if (t) {
      node.tail = plain(t, node.kind === NodeKind.List);
    }
    const l = leadBuf.get(node);
    if (l) {
      node.lead = plain(l, node.parent?.kind === NodeKind.List);
    }
    for (const c of node.children) {
      finalize(c);
    }
    if (node.documentData) {
      node.documentData = nodeFromCanvas(node).data;
    }
  };
  finalize(root);

  if (!rootFromHeading) {
    const minLevel = root.children.reduce(
      (m, c) => (c.kind === NodeKind.Heading ? Math.min(m, c.level) : m),
      7,
    );
    root.level = minLevel === 7 ? 1 : minLevel - 1;
  }
  // 隐藏的节点摘出去（中心主题不算）；它们的行号也去掉，那几行算前面的节点。
  // 放在算根节点级别之后：最高一级的标题全隐藏了，写回的级别也不能变
  // 带 %%summary-topic%% 的节点挂成概要主题；要在摘隐藏节点之前，跨度按文件里的兄弟算
  attachSummaryTopics(root);
  fixTopics(root);
  // 列表子节点全是有序列表（1. 2. 3.）的一组：这组带编号
  walkAll(root, (n) => {
    if (n.numbered) {
      return;
    }
    const lists = n.children.filter((c) => c.kind === NodeKind.List);
    if (lists.length && lists.every((c) => orderedBullet(c.bullet))) {
      n.numbered = true;
    }
  });
  if (!opts.showHidden) {
    stripHidden(root, (n) => opts.lines?.delete(n));
  }

  const style: DocStyle = {
    ...DEFAULT_STYLE,
    ...opts.style,
    indent: detectIndent(indents) ?? opts.style?.indent ?? DEFAULT_STYLE.indent,
    bullet:
      mostCommon(bullets.filter((b) => /^[-*+]$/.test(b))) ??
      opts.style?.bullet ??
      DEFAULT_STYLE.bullet,
    blankBeforeList:
      blankBeforeList ?? opts.style?.blankBeforeList ?? DEFAULT_STYLE.blankBeforeList,
    // 一样多（或没有可比的）时保持插件原来的写法：空一行
    blankBeforeHeading:
      headingGaps + headingTight
        ? headingGaps >= headingTight
        : (opts.style?.blankBeforeHeading ?? DEFAULT_STYLE.blankBeforeHeading),
    headingsOnly: opts.headingsOnly || undefined,
    quoteListNotes: opts.quoteListNotes || undefined,
  };

  const source = splitDocumentSource(src);
  root.virtual = !rootFromHeading && !fragment;
  const originalLines = src.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g) ?? [];
  const rootOffset = originalLines.slice(0, start + firstRoot).join("").length;
  const bodyOffset = src.length - source.body.length;
  const rawPreamble = firstRoot > 0 ? src.slice(bodyOffset, rootOffset) : "";
  return {
    root,
    source,
    ...(footnotes ? { footnotes } : {}),
    frontmatter,
    preamble:
      !fragment && firstRoot < 0
        ? splitDocumentSource(content).body
        : !fragment
          ? rawPreamble
          : joinNote(preamble),
    rootFromHeading,
    style,
  };
}
