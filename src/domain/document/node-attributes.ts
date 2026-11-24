/** Markdown 持久属性契约；字段名称与指令 key 对齐，不包含引擎样式或选中态。 */
import type { RelationRef, SummaryEntry } from '@/src/domain/relations';
import type { BranchSide } from './node-layout';

export interface NodeAttributes {
	/** 文件内持久标识（%%id%%）；与引擎生成的 uid 分开。 */
	id?: string;
	/** 根的直接分支方向；省略等于 auto，后代继承布局方向。 */
	side?: BranchSide;
	/** 文档折叠状态；省略等于展开，不表示临时搜索揭示状态。 */
	fold?: boolean;
	/** 节点颜色 #rrggbb；none 显式阻断祖先配色，省略表示继承。 */
	color?: string;
	/** 从本节点发出的联系；每条对应一个 %%rel%%。 */
	rel?: RelationRef[];
	/** 从本节点开始覆盖兄弟的概要；每条对应一个 %%sum%%。 */
	sum?: SummaryEntry[];
}
