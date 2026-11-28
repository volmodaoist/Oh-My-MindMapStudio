/** 持久文档模型；没有 DOM、父指针或引擎实例。Markdown 是唯一文件格式。 */
export type BranchSide = "left" | "right" | "auto";
export interface Position {
  x: number;
  y: number;
}
export type AnchorSide = "left" | "right" | "top" | "bottom" | "auto";

/** auto 锚点由布局计算；固定锚点的控制量相对边缘端点。 */
export interface RelationGeometry {
  fromDir: AnchorSide;
  fromRange: number;
  toDir: AnchorSide;
  toRange: number;
  ctl1: Position;
  ctl2: Position;
}
export interface RelationRef {
  target: string;
  label: string;
  geo?: RelationGeometry;
  /** 尚未拖出双控制点时的弧顶偏移，位于两节点中点之外。 */
  bend?: Position;
  color?: string;
  line?: "curve" | "straight" | "elbow";
}
export interface SummaryEntry {
  count: number;
  text: string;
  width?: number;
  topic?: MarkdownNode;
}
export interface NodeAttributes {
  id?: string;
  side?: BranchSide;
  fold?: boolean;
  color?: string;
  rel?: RelationRef[];
  sum?: SummaryEntry[];
  /** 节点直接可见的显式批注，保存为 %%note:"…"%%；不控制正文展开。 */
  note?: string;
  pos?: Position;
  layout?: string;
  width?: number;
  box?: { count: number; title: string };
  callout?: string;
  calloutColor?: string;
  hidden?: boolean;
  numbered?: boolean;
  table?: boolean;
  review?: boolean;
  reviewId?: string;
  summaryTopic?: number;
}
export interface NodeSource {
  /** 节点标签下面的 Markdown 正文；代码块、表格与插件内容均存于此。 */
  body?: string;
  /** 原始节点内容，不含标题/列表前缀；包含隐藏的指令行。 */
  raw: string;
  /** 与 raw 同次解析的显示文本基线，不能用它替换原文。 */
  derivedText: string;
  directiveTail?: string;
  /** 原文件行内注释的位置绑定；新写入统一使用独立指令行。 */
  inlineDirective?: string;
  /** 结构和原文位置归源码绑定，不属于 %% 属性。 */
  kind: "heading" | "list";
  level: number;
  bullet: string;
  lead?: string;
  tail?: string;
  hardBreak?: boolean;
  markerGap?: number;
  blockId?: string;
}
/**
 * @example
 * {
 *   text: "学习 React",
 *   source: {
 *     raw: "学习 [[React笔记|React]]\n%%side:left,fold:1%%",
 *     derivedText: "学习 React",
 *     directiveTail: "%%side:left,fold:1%%",
 *     kind: "heading", level: 1, bullet: ""
 *   },
 *   attrs: { side: "left", fold: true }
 * }
 */
export interface MarkdownNodeData {
  uid: string;
  text: string;
  source: NodeSource;
  attrs: NodeAttributes;
}
export interface MarkdownNode {
  data: MarkdownNodeData;
  children: MarkdownNode[];
}
export interface MarkdownSource {
  frontmatter: string | null;
  gap: string;
  body: string;
}
export interface MarkdownStyle {
  indent: string;
  bullet: string;
  blankBeforeList: boolean;
  blankBeforeHeading: boolean;
  maxHeadingLevel: number;
  headingsOnly?: boolean;
  quoteListNotes?: boolean;
}
/** 有序块是唯一结构来源；不同时维护可写 roots 和 blocks。 */
export type DocumentBlock = { kind: "raw"; raw: string } | { kind: "tree"; root: MarkdownNode };
export interface MarkdownDocument {
  /** 文件末尾脚注定义的 Markdown 原文；属于文件，可被多个节点共享。 */
  footnotes?: string;
  source: MarkdownSource;
  /** Current header; source.frontmatter remains the original formatting baseline. */
  frontmatter?: string | null;
  blocks: DocumentBlock[];
  style: MarkdownStyle;
}
export function documentRoots(document: MarkdownDocument): MarkdownNode[] {
  return document.blocks.flatMap((block) => (block.kind === "tree" ? [block.root] : []));
}
