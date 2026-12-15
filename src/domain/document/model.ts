import type { FolderEntryKind } from "@/src/domain/folders/model";
/** 持久文档模型；没有 DOM、父指针或引擎实例。Markdown 是唯一文件格式。 */
/** 一级分支方向；成员值直接对应 Markdown 的 side 字段。 */
export enum BranchSide {
  Left = "left",
  Right = "right",
  Auto = "auto",
}
export interface Position {
  x: number;
  y: number;
}
/** 联系线锚点方向；Auto 交由布局计算。 */
export enum AnchorSide {
  Left = "left",
  Right = "right",
  Top = "top",
  Bottom = "bottom",
  Auto = "auto",
}

/** 持久节点种类，文档解析与运行时树共用。 */
export enum NodeKind {
  Heading = "heading",
  List = "list",
}

/** 联系线形态；运行时和 UI 使用同一组值。 */
export enum RelationLine {
  Curve = "curve",
  Straight = "straight",
  Elbow = "elbow",
}

/** 文档有序块的判别标签，不另维护可写 roots。 */
export enum DocumentBlockKind {
  Raw = "raw",
  Tree = "tree",
}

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
  line?: RelationLine;
}
export interface SummaryEntry {
  count: number;
  text: string;
  width?: number;
  topic?: MarkdownNode;
}
export interface NodeAttributes {
  /** 文件夹模式的真实 Vault 路径；普通导图不需要此绑定。 */
  path?: string;
  /** 绑定目标类型，决定回写操作器如何处理结构变更。 */
  entryKind?: FolderEntryKind;
  /** 虚拟快捷方式在全局隐藏文件中的记录 ID。 */
  shortcutId?: string;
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
  /** 原始节点内容，不含标题/列表前缀；包含行尾的隐藏指令。 */
  raw: string;
  /** 与 raw 同次解析的显示文本基线，不能用它替换原文。 */
  derivedText: string;
  /** 节点行尾指令的位置绑定；属性之间使用分号。 */
  inlineDirective?: string;
  /** 结构和原文位置归源码绑定，不属于 %% 属性。 */
  kind: NodeKind;
  level: number;
  bullet: string;
  lead?: string;
  tail?: string;
  hardBreak?: boolean;
  blockId?: string;
}
/**
 * @example
 * {
 *   text: "学习 React",
 *   source: {
 *     raw: "学习 [[React笔记|React]] %%side:left;fold:1%%",
 *     derivedText: "学习 React",
 *     inlineDirective: " %%side:left;fold:1%%",
 *     kind: NodeKind.Heading, level: 1, bullet: ""
 *   },
 *   attrs: { side: BranchSide.Left, fold: true }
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
export type DocumentBlock =
  | { kind: DocumentBlockKind.Raw; raw: string }
  | { kind: DocumentBlockKind.Tree; root: MarkdownNode };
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
  return document.blocks.flatMap((block) =>
    block.kind === DocumentBlockKind.Tree ? [block.root] : [],
  );
}
