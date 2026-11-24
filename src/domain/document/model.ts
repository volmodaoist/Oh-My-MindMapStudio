/** Markdown 文档契约；不依赖引擎、宿主或 DOM。 */
import type { MdNodeMeta } from './node-meta';
import type { NodeAttributes } from './node-attributes';

/** 节点源码绑定；新建节点可以尚未绑定，解析器保证 raw 和 derivedText 同源。 */
export interface NodeSource {
	/** 原始内容（不含标题/列表前缀），含续行和指令；不能用显示文本替代。 */
	raw?: string;
	/** 与 raw 同次解析的显示文本基线。 */
	derivedText?: string;
	/** 从显示文本剥离的尾部指令，正文编辑后仍需保留。 */
	directiveTail?: string;
}

/**
 * 源码绑定与节点身份；额外投影字段由所属适配层提供类型。
 *
 * @example
 * Markdown 输入：
 * ```markdown
 * # 学习 [[React笔记|React]]
 * %%side:left,fold:1%%
 * %%id:a1b2c3%%
 * ```
 * 解析后的节点 data（省略结构与引擎字段）：
 * ```ts
 * {
 *   text: "学习 React",
 *   source: {
 *     raw: "学习 [[React笔记|React]]\n%%side:left,fold:1%%\n%%id:a1b2c3%%",
 *     derivedText: "学习 React",
 *     directiveTail: "%%side:left,fold:1%%\n%%id:a1b2c3%%"
 *   },
 *   attrs: { id: "a1b2c3", side: "left", fold: true }
 * }
 * ```
 * derivedText 是与原文同次解析的文本基线；若 text 被编辑，可据此判断原文已过期。
 * directiveTail 保留隐藏的指令原文，attrs 提供其类型化结果；接受原文提交时同步重建。
 * raw 不包含标题前缀 #，其类型和级别分别保存在 mdType/mdLevel 中。
 */
export interface MarkdownNodeData extends MdNodeMeta {
	text?: string;
	uid?: string;
	/** 由源码解析的文档属性；仅通过 Markdown 提交通道更新。 */
	attrs?: NodeAttributes;
	/** 原文与解析基线随节点身份和历史快照一起传递。 */
	source?: NodeSource;
	[key: string]: unknown;
}

/** 权威树的结构面；泛型允许适配层携带类型明确的派生字段。 */
export interface MarkdownNode<TData extends MarkdownNodeData = MarkdownNodeData> {
	data: TData;
	children: MarkdownNode<TData>[];
}

/** 原始文件分段；三段相接必须逐字还原输入，包括 BOM、CRLF 与头后空行。 */
export interface MarkdownSource {
	/** 文件头（含围栏和闭合行换行）；无 YAML 时可仅为 BOM，否则 null。 */
	frontmatter: string | null;
	/** 文件头与正文之间的空白行；没有文件头时为空。 */
	gap: string;
	/** 原始正文，不是序列化后的规范化结果。 */
	body: string;
}

/** 解析结果同时保留原始来源与可编辑树；树的根仍是文件名对应的虚拟根。 */
export interface MarkdownDocument<TData extends MarkdownNodeData = MarkdownNodeData>
	extends MarkdownSource {
	tree: MarkdownNode<TData>;
}
