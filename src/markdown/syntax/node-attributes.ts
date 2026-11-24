/** 节点属性解码的唯一编排入口；各指令值的校验仍由所属领域模块负责。 */
import { readLayoutDirectives, type NodeAttributes } from '@/src/domain/document';
import {
	parseDirectiveLines, relationStateOfSource, summariesOfSource,
} from '@/src/domain/relations';

/** 原文 → 类型明确的持久属性；非法段保留在原文，但不进入属性。 */
export function parseNodeAttributes(raw: string, directiveTail: string): NodeAttributes {
	const attrs: NodeAttributes = {};
	const layout = readLayoutDirectives(parseDirectiveLines(directiveTail));
	if (layout?.side !== undefined && layout.side !== 'auto') attrs.side = layout.side;
	if (layout?.fold) attrs.fold = true;
	const relation = relationStateOfSource(raw);
	if (relation.id !== null) attrs.id = relation.id;
	if (relation.refs.length) attrs.rel = [...relation.refs];
	const summaries = summariesOfSource(raw);
	if (summaries.length) attrs.sum = summaries;
	return attrs;
}
