import type { DocStyle, MindNode } from "@/src/engine/nodes";
export interface ParseOptions {
  /** 没有一级标题时用作根节点标签（通常是文件名） */
  fallbackTitle?: string;
  style?: Partial<DocStyle>;
  /** 传进来就记下每个节点在源文本里的行号（0 起，含 frontmatter） */
  lines?: Map<MindNode, number>;
  /** 唯一的一级标题升格为中心主题（默认）；false 时中心主题始终是 fallbackTitle，一级标题作为它的子节点 */
  rootFromH1?: boolean;
  /** 只把标题当节点：列表照原样算进它所在标题的备注（写回时一字不动） */
  headingsOnly?: boolean;
  /** 设置「列表项下的备注写成引用块」：整段都是 > 开头的列表项备注读进来时去掉一层 >，写回时每行再加上 */
  quoteListNotes?: boolean;
  /** 带 %%hide%% 的节点也留在树里（「显示隐藏的节点」）；默认摘出去，不显示 */
  showHidden?: boolean;
}

/** 节点路径和行号互查时要和视图用同一套规则（根节点、只认标题、隐藏节点），否则路径对不上 */
export type RootRule = Pick<ParseOptions, "rootFromH1" | "headingsOnly" | "showHidden" | "quoteListNotes">;

