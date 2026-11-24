/** 渲染和持久属性解码共用保护区，独立扫描实例不能相互改变位置。 */
import { describe, expect, it } from 'vitest';
import { createMarkupRegex } from '@/src/core/markdown-markup';

describe('共同扫描语法', () => {
	it('代码/数学先作为整体消费，内部指令不被提取', () => {
		const raw = '`%%color:#fff%%` $%%color:#000%%$ %%color:#f00%%';
		const comments = [...raw.matchAll(createMarkupRegex('[^\\]]+'))]
			.flatMap(match => match.groups?.comment ? [match.groups.comment] : []);
		expect(comments).toEqual(['%%color:#f00%%']);
	});
	it('两个消费者各自获得独立 lastIndex', () => {
		const first = createMarkupRegex('[^\\]]+');
		const second = createMarkupRegex('[^\\]]+');
		first.exec('%%color:#fff%%');
		expect(first.lastIndex).toBeGreaterThan(0);
		expect(second.lastIndex).toBe(0);
	});
});
