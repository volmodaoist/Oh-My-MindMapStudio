/** 行内扫描的共同语法来源；渲染与属性解析使用独立正则实例，避免 lastIndex 串扰。 */
const ESCAPABLE_CLASS = /[*_~=`#|\\$]/.source;

const MATH_SOURCE =
	'\\$\\$(?<mathBlock>[\\s\\S]*?\\S[\\s\\S]*?)\\$\\$(?!\\d)' +
	'|' +
	'\\$(?!\\s)(?<math>[^$\\n]*?\\S)\\$(?!\\d)';

/** footnoteIdSource 由 Markdown 语法层提供；core 不反向依赖编解码器。 */
export function createMarkupRegex(footnoteIdSource: string): RegExp {
	return new RegExp(
		[
			'(?<comment>%%[\\s\\S]*?%%)',
			'(?<fence>(?:`{3,}|~{3,}))(?<fenceCode>[\\s\\S]*?)\\k<fence>',
			'(?<ticks>`+)(?<code>(?:[^`\\n]|`(?!\\k<ticks>))+?)\\k<ticks>',
			'\\\\(?<escaped>' + ESCAPABLE_CLASS + ')',
			// 脚注引用 `[^id]`：排在转义之后（`\<可转义字符>` 先消费），数学之前
			// （`$[^1]$` 按公式整体消费，不会被拆出徽标）。**id 字符类与定义侧
			// 同源**（`md-footnote.FOOTNOTE_ID_SOURCE`）：两处各写一份时，
			// 「定义认、引用不认」（如 id 含逗号）就会出现徽标点不到定义。
			'\\[\\^(?<footnote>' + footnoteIdSource + ')\\](?!:)',
			MATH_SOURCE,
			'\\*\\*\\*(?<boldItal>\\S(?:[^*\\n]*\\S)?)\\*\\*\\*',
			'(?<![\\p{L}\\p{N}])___(?<boldItalU>\\S(?:[^_\\n]*\\S)?)___(?![\\p{L}\\p{N}])',
			'\\*\\*(?<bold>\\S(?:(?:(?!\\*\\*)[^\\n])*\\S)?)\\*\\*',
			'(?<![\\p{L}\\p{N}])__(?<boldU>\\S(?:(?:(?!__)[^\\n])*\\S)?)__(?![\\p{L}\\p{N}])',
			'~~(?<strike>\\S(?:[^~\\n]*\\S)?)~~',
			'==(?<mark>\\S(?:[^=\\n]*\\S)?)==',
			'(?<!\\*)\\*(?!\\*)(?<ital>[^*\\s](?:(?:[^*\\n]|\\*\\*[^*\\n]*?\\*\\*)*[^*\\s])?)\\*(?!\\*)',
			'(?<![\\p{L}\\p{N}])_(?<italU>\\S(?:[^_\\n]*\\S)?)_(?![\\p{L}\\p{N}])',
		].join('|'),
		'gu',
	);
}
