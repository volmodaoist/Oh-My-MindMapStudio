/** 标准 color key、非法值与指令保护区；原文不得因解码被修改。 */
import { describe, expect, it } from 'vitest';
import { applyRawToNode, parseMdOutline } from '@/src/markdown';
import { colorDirectiveOf } from '@/src/markdown/syntax/node-color';

describe('节点配色属性', () => {
	it('颜色与阻断继承都使用 color 字段；不再解释裸颜色标记', () => {
		expect(colorDirectiveOf('%%color:#f0a%%')).toBe('#ff00aa');
		expect(colorDirectiveOf('%%color:none%%')).toBe('none');
		expect(colorDirectiveOf('%%#fff%%')).toBeNull();
		expect(colorDirectiveOf('%%none%%')).toBeNull();
	});
	it('读取原文时不会把代码、数学、粗体中的注释当作属性', () => {
		for (const raw of ['`%%color:#fff%%`', '$%%color:#fff%%$', '**%%color:#fff%%**']) {
			expect(colorDirectiveOf(raw)).toBeNull();
		}
	});
	it('color 与联系、布局和概要一起解析，重写颜色不丢其它属性', () => {
		const raw = '# 主题\n%%id:a1b2c3%%\n%%color:#abc%%\n%%side:left,fold:1%%\n%%rel:d4e5f6 | 依赖%%\n%%sum:2 | 总结%%';
		const data = parseMdOutline(raw, '文件').tree.children[0]!.data;
		expect(data.attrs).toMatchObject({ color: '#aabbcc', id: 'a1b2c3', side: 'left', fold: true,
			rel: [{ target: 'd4e5f6', label: '依赖' }], sum: [{ count: 2, text: '总结' }] });
		applyRawToNode(data, data.source!.raw!.replace('color:#abc', 'color:none'));
		expect(data.attrs?.color).toBe('none');
		expect(data.attrs?.rel).toEqual([{ target: 'd4e5f6', label: '依赖' }]);
		applyRawToNode(data, '主题\n%%color:invalid%%');
		expect(data.attrs).toBeUndefined();
		expect(data.source?.raw).toBe('主题\n%%color:invalid%%');
	});
});
