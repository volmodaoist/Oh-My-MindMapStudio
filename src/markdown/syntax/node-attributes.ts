/** 节点属性解码的唯一编排入口；各指令值的校验仍由所属领域模块负责。 */
import { nodeInlineSource, readLayoutDirectives, type MarkdownNodeData, type NodeAttributes } from '@/src/domain/document';
import {
	splitDirectiveSegments, relationStateOfSource, summariesOfSource,
} from '@/src/domain/relations';
import { colorDirectiveOf } from './node-color';

/** 原文 → 类型明确的持久属性；非法段保留在原文，但不进入属性。 */
export function parseNodeAttributes(raw: string): NodeAttributes {
	const attrs: NodeAttributes = {};
	const color = colorDirectiveOf(raw);
	if (color !== null) attrs.color = color;
	const layout = readLayoutDirectives(splitDirectiveSegments(raw).segments);
	if (layout?.side !== undefined && layout.side !== 'auto') attrs.side = layout.side;
	if (layout?.fold) attrs.fold = true;
	const relation = relationStateOfSource(raw);
	if (relation.id !== null) attrs.id = relation.id;
	if (relation.refs.length) attrs.rel = [...relation.refs];
	const summaries = summariesOfSource(raw);
	if (summaries.length) attrs.sum = summaries;
	return attrs;
}

/** 源码绑定变化后的唯一属性重建入口；不写文件、不渲染、不修改源码。 */
export function refreshNodeAttributes(data: MarkdownNodeData): void {
	const attrs = parseNodeAttributes(data.source?.raw ?? nodeInlineSource(data));
	if (Object.keys(attrs).length) data.attrs = attrs;
	else delete data.attrs;
}
