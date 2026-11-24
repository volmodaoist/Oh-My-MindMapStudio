/** 持久属性与 Markdown key 的契约：类型、去重、非法值及原文提交同步。 */
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { NodeAttributes } from '@/src/domain/document';
import { applyRawToNode, parseMdOutline } from '@/src/markdown';
import { parseNodeAttributes, refreshNodeAttributes } from '@/src/markdown/syntax/node-attributes';

describe('节点持久属性', () => {
	it('解析身份、方向、折叠、联系与概要，字段名对应 Markdown', () => {
		const tail = '%%id:a1b2c3%%\n%%side:left,fold:1%%\n%%rel:d4e5f6 | 依赖%%\n%%sum:2 | 结论%%';
		const attrs = parseNodeAttributes(`主题\n${tail}`);
		expect(attrs).toEqual({ id: 'a1b2c3', side: 'left', fold: true,
			rel: [{ target: 'd4e5f6', label: '依赖' }], sum: [{ count: 2, text: '结论' }] });
		expectTypeOf(attrs).toEqualTypeOf<NodeAttributes>();
		expectTypeOf(attrs.fold).toEqualTypeOf<boolean | undefined>();
	});
	it('未知/非法属性不产生语义；自动与展开不存冗余状态', () => {
		const tail = '%%side:auto,fold:0%%\n%%id:bad%%\n%%rel:missing%%\n%%sum:0%%';
		expect(parseNodeAttributes(`主题\n${tail}`)).toEqual({});
	});
	it('解析和再次原文提交同步属性，删除指令清掉已解析状态', () => {
		const data = parseMdOutline('# 主题\n%%side:left,fold:1%%', '文件').tree.children[0]!.data;
		expect(data.attrs).toEqual({ side: 'left', fold: true });
		applyRawToNode(data, '新主题\n%%id:a1b2c3%%');
		expect(data.attrs).toEqual({ id: 'a1b2c3' });
		applyRawToNode(data, '新主题');
		expect(data.attrs).toBeUndefined();
	});
	it('源码绑定先于引擎文本更新时仍按新原文重建，不读取旧显示文本或尾块', () => {
		const data = { text: '旧主题', attrs: { side: 'left' as const },
			source: { raw: '新主题\n%%side:right%%', derivedText: '新主题', directiveTail: '%%side:left%%' } };
		refreshNodeAttributes(data);
		expect(data.attrs).toEqual({ side: 'right' });
		expect(data.text).toBe('旧主题');
	});

});
