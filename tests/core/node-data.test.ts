/** 持久属性与引擎投影分离；源码和属性不受布局、临时视图状态影响。 */
import { describe, expect, it } from 'vitest';
import { projectNodeLayout, type MdNodeData } from '@/src/core/node-data';

describe('布局投影', () => {
	it('投影后删除持久布局也能清理引擎旧值，不修改源码或属性', () => {
		const data: MdNodeData = {
			text: '主题', attrs: { side: 'left', fold: true },
			source: { raw: '主题\n%%side:left,fold:1%%', derivedText: '主题' },
		};
		const before = JSON.stringify({ attrs: data.attrs, source: data.source });
		projectNodeLayout(data);
		expect(data.dir).toBe('left');
		expect(data.expand).toBe(false);
		expect(JSON.stringify({ attrs: data.attrs, source: data.source })).toBe(before);
		delete data.attrs;
		projectNodeLayout(data);
		expect(data.dir).toBeUndefined();
		expect(data.expand).toBe(true);
	});
});
