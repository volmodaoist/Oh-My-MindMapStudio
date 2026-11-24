/** 节点配色的纯读取：属性与渲染共用保护区、值校验和第一处有效颜色规则。 */
import { createMarkupRegex } from '@/src/core/markdown-markup';
import { colorDirectiveValueOf } from '@/src/domain/color';
import { FOOTNOTE_ID_SOURCE } from './md-footnote';

const COLOR_DIRECTIVE_SCAN_RE = createMarkupRegex(FOOTNOTE_ID_SOURCE);

/** 原文里的一处合法指令：位置（`[start, end)`）与取值（`#rrggbb` / 哨兵 `none`） */
export interface ColorDirectiveRange {
	start: number;
	end: number;
	color: string;
}



/**
 * 逐处产出原文里的合法指令——「哪些注释段算指令」的**唯一判定**（读写共用。
 * 各写一份 `groups.comment` + 值域筛选，保护区或值域的边界迟早只改到一边）。
 *
 * - 只认注释段（`MARKUP_RE` 的 `comment` 分支）：围栏代码 / 行内代码 / 数学内的
 *   同形态由备选顺序整段吃掉，不算指令；写在其它标记内部（`**%%color:#fff%%**`）同理。
 * - 值不合法（`%%备注%%` / `%%color:#12%%` / 4·8 位 alpha / `%%color:#none%%`）**不算指令**，
 *   仍按普通注释隐藏（2026-10-27 用户裁决，不做可见报错）。
 */
export function* colorDirectiveRanges(raw: string): Generator<ColorDirectiveRange> {
	// 没有注释定界符就必然没有指令：跳过整行扫描（热点路径，每次渲染每节点都跑）
	if (!raw.includes('%%')) {
		return;
	}
	for (const match of raw.matchAll(COLOR_DIRECTIVE_SCAN_RE)) {
		const comment = match.groups?.comment;
		if (!comment) {
			continue;
		}
		// 去掉两侧 `%%` 定界符：`%%color:#89CFF0%%` → `#89CFF0`
		const color = colorDirectiveValueOf(comment.slice(2, -2));
		if (!color) {
			continue;
		}
		yield { start: match.index, end: match.index + match[0].length, color };
	}
}

/**
 * 节点配色指令：`%%color:#89CFF0%%`（六/三位十六进制）或 `%%color:none%%`（哨兵：自己回落主题
 * 并阻断祖先色下传）。返回**第一处**合法指令的取值，没有则 null。
 *
 * 这里只负责「读出取值」：落到样式在 `engine/mindmap-colors`，继承在
 * `domain/color.walkColorDirectives`。
 */
export function colorDirectiveOf(raw: string): string | null {
	for (const range of colorDirectiveRanges(raw)) {
		return range.color;
	}
	return null;
}
