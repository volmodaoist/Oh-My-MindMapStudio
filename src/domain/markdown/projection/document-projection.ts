import { AnchorSide, DocumentBlockKind } from "@/src/domain/document";
import { BranchSide } from "@/src/domain/document";
import { NodeKind } from "@/src/domain/document";
/** Markdown 适配层拥有文档与画布的双向转换；父指针/临时样式不进入持久数据。 */
import type {
  MarkdownDocument,
  MarkdownNode,
  MarkdownNodeData,
  NodeAttributes,
  RelationRef,
} from "@/src/domain/document";
import { documentRoots, nodeMarkdown, isNodeTextEdited } from "@/src/domain/document";
import { plainText } from "@/src/domain/content";
import { persistentColor } from "@/src/domain/content";
import { writeNodeAttributes } from "@/src/domain/markdown/syntax/attributes-write";
import {
  allChildren,
  createNode,
  isBranchLayout,
  stripHidden,
  type MindDoc,
  type MindNode,
  type Relation,
} from "@/src/domain/mindmap/nodes";

const span = (group: { span: number; raw?: { span: number; visible: number } }) =>
  group.raw?.visible === group.span ? group.raw.span : group.span;
/** 设置值或删除旧属性；不能用对象合并让已删除的字段复活。 */
function assign<K extends keyof NodeAttributes>(
  attrs: NodeAttributes,
  key: K,
  value: NodeAttributes[K],
): void {
  if (
    value === undefined ||
    value === "" ||
    (value === false && attrs[key] !== false) ||
    (Array.isArray(value) && !value.length)
  ) {
    delete attrs[key];
  } else {
    attrs[key] = value;
  }
}
export function attributesFromCanvas(node: MindNode): NodeAttributes {
  const attrs: NodeAttributes = node.documentData ? structuredClone(node.documentData.attrs) : {};
  assign(attrs, "id", node.anchor);
  assign(attrs, "fold", node.folded || (attrs.fold === false ? false : undefined));
  assign(
    attrs,
    "side",
    node.side ?? (attrs.side === BranchSide.Auto ? BranchSide.Auto : undefined),
  );
  assign(
    attrs,
    "color",
    persistentColor(node.color) ?? (attrs.color === "none" ? "none" : undefined),
  );
  assign(attrs, "note", node.annotation);
  assign(attrs, "pos", node.float && { ...node.float });
  assign(
    attrs,
    "layout",
    node.layout ?? (attrs.layout && !isBranchLayout(attrs.layout) ? attrs.layout : undefined),
  );
  assign(attrs, "width", node.width);
  assign(attrs, "box", node.box && { count: span(node.box), title: node.box.title });
  assign(attrs, "callout", node.callout);
  assign(attrs, "calloutColor", node.callout ? persistentColor(node.calloutColor) : undefined);
  assign(attrs, "hidden", node.hidden);
  assign(
    attrs,
    "numbered",
    (node.numbered &&
      (attrs.numbered ||
        !node.children.length ||
        node.children.some((child) => child.kind === NodeKind.Heading))) ||
      undefined,
  );
  assign(attrs, "table", node.table);
  assign(attrs, "review", node.review);
  assign(attrs, "reviewId", node.reviewId);
  assign(
    attrs,
    "summaryTopic",
    node.topicOf?.summary?.topic?.id === node.id ? span(node.topicOf.summary) : node.topicSpan,
  );
  assign(attrs, "rel", node.rels?.map(relationFromCanvas));
  const summary = node.summary && {
    count: span(node.summary),
    text: node.summary.text,
    ...(node.summary.width ? { width: node.summary.width } : {}),
    ...(node.summary.topic ? { topic: nodeFromCanvas(node.summary.topic) } : {}),
  };
  assign(attrs, "sum", summary ? [summary, ...(attrs.sum?.slice(1) ?? [])] : undefined);
  return attrs;
}
function relationFromCanvas(ref: Relation): RelationRef {
  const geo =
    ref.c1 && ref.c2
      ? {
          fromDir: AnchorSide.Auto,
          fromRange: 0,
          toDir: AnchorSide.Auto,
          toRange: 0,
          ...ref.geo,
          ctl1: { ...ref.c1 },
          ctl2: { ...ref.c2 },
        }
      : ref.geo;
  return {
    target: ref.to,
    label: ref.label,
    ...(geo ? { geo } : ref.c ? { bend: { ...ref.c } } : {}),
    ...(ref.color ? { color: ref.color } : {}),
    ...(ref.shape ? { line: ref.shape } : {}),
  };
}
export function nodeFromCanvas(node: MindNode): MarkdownNode {
  const attrs = attributesFromCanvas(node);
  const previous = node.documentData?.source;
  const previousTail = previous?.inlineDirective ?? "";
  const tail = writeNodeAttributes(attrs, previousTail);
  const markdown =
    previous && node.text === nodeMarkdown(previous).trimEnd() ? nodeMarkdown(previous) : node.text;
  const unchanged =
    !!previous && node.text === nodeMarkdown(previous).trimEnd() && tail === previousTail;
  const text = plainText(markdown).trim();
  const data: MarkdownNodeData = {
    uid: node.id,
    text,
    attrs,
    source: {
      ...(unchanged ? previous : {}),
      raw: unchanged ? previous.raw : markdown + (tail ? ` ${tail.trim()}` : ""),
      derivedText: text,
      ...(!unchanged && tail ? { inlineDirective: ` ${tail.trim()}` } : {}),
      body: node.body || undefined,
      kind: node.kind,
      level: node.level,
      bullet: node.bullet,
      ...(node.lead ? { lead: node.lead } : {}),
      ...(node.tail ? { tail: node.tail } : {}),
      ...(node.hardBreak ? { hardBreak: true } : {}),
      ...(node.blockId ? { blockId: node.blockId } : {}),
    },
  };
  return { data, children: allChildren(node).map(nodeFromCanvas) };
}
export function nodeToCanvas(node: MarkdownNode, parent: MindNode | null = null): MindNode {
  const { data } = node;
  const { attrs, source } = data;
  const sum = attrs.sum?.[0];
  const result = createNode({
    parent,
    id: data.uid,
    documentData: data,
    text: isNodeTextEdited(data) ? data.text : nodeMarkdown(source).trimEnd(),
    kind: source.kind,
    level: source.level,
    bullet: source.bullet,
    lead: source.lead,
    tail: source.tail,
    hardBreak: source.hardBreak,
    blockId: source.blockId,
    body: source.body,
    annotation: attrs.note,
    anchor: attrs.id,
    folded: attrs.fold,
    side: attrs.side === BranchSide.Auto ? undefined : attrs.side,
    color: attrs.color === "none" ? undefined : attrs.color,
    float: attrs.pos && { ...attrs.pos },
    layout: attrs.layout && isBranchLayout(attrs.layout) ? attrs.layout : undefined,
    width: attrs.width,
    box: attrs.box && { span: attrs.box.count, title: attrs.box.title },
    callout: attrs.callout,
    calloutColor: attrs.calloutColor,
    hidden: attrs.hidden,
    numbered: attrs.numbered,
    table: attrs.table,
    review: attrs.review,
    reviewId: attrs.reviewId,
    topicSpan: attrs.summaryTopic,
    rels: attrs.rel?.map((ref) => ({
      to: ref.target,
      label: ref.label,
      ...(ref.geo ? { geo: structuredClone(ref.geo) } : {}),
      ...(ref.color ? { color: ref.color } : {}),
      ...(ref.line ? { shape: ref.line } : {}),
      ...(ref.bend ? { c: { ...ref.bend } } : {}),
      ...(ref.geo ? { c1: { ...ref.geo.ctl1 }, c2: { ...ref.geo.ctl2 } } : {}),
    })),
    summary: sum && { span: sum.count, text: sum.text, ...(sum.width ? { width: sum.width } : {}) },
  });
  result.children = node.children.map((child) => nodeToCanvas(child, result));
  const lists = result.children.filter((child) => child.kind === NodeKind.List);
  if (
    attrs.numbered === undefined &&
    lists.length &&
    lists.every((child) => /^\d+[.)]$/.test(child.bullet))
  ) {
    result.numbered = true;
  }
  if (sum?.topic) {
    result.summary!.topic = nodeToCanvas(sum.topic, parent);
    result.summary!.topic.topicOf = result;
    result.summary!.topic.topicSpan = undefined;
  }
  return result;
}
export function documentFromCanvas(doc: MindDoc): MarkdownDocument {
  const roots = doc.rootFromHeading
    ? [doc.root]
    : allChildren(doc.root).filter((node) => node.kind === NodeKind.Heading && node.level === 1);
  const source = doc.source ?? { frontmatter: doc.frontmatter || null, gap: "\n", body: "" };
  const raw = doc.preamble || (!doc.rootFromHeading ? doc.root.body : "");
  return {
    source,
    ...(doc.footnotes ? { footnotes: doc.footnotes } : {}),
    frontmatter: doc.frontmatter || null,
    style: { ...doc.style },
    blocks: [
      ...(raw ? [{ kind: DocumentBlockKind.Raw as const, raw }] : []),
      ...roots.map((root) => ({
        kind: DocumentBlockKind.Tree as const,
        root: nodeFromCanvas(root),
      })),
    ],
  };
}
export function documentToCanvas(document: MarkdownDocument, showHidden = false): MindDoc {
  const roots = documentRoots(document);
  const single = roots.length === 1;
  const root = single
    ? nodeToCanvas(roots[0])
    : createNode({ parent: null, kind: NodeKind.Heading, level: 0, virtual: true });
  if (!single) {
    root.children = roots.map((node) => nodeToCanvas(node, root));
  }
  if (!showHidden) {
    stripHidden(root);
  }
  return {
    root,
    rootFromHeading: single,
    source: document.source,
    ...(document.footnotes ? { footnotes: document.footnotes } : {}),
    frontmatter:
      document.frontmatter !== undefined
        ? (document.frontmatter ?? "")
        : (document.source.frontmatter ?? ""),
    preamble: document.blocks
      .filter((block) => block.kind === DocumentBlockKind.Raw)
      .map((block) => block.raw)
      .join("\n"),
    style: { ...document.style },
  };
}
